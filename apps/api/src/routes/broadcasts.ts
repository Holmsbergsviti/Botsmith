import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';
import { decryptToken } from '../lib/crypto.js';
import { sendFlowMessage } from '../lib/telegram.js';

// Broadcasts to everyone (or one tag). Mounted under /api/bots/:id
//
// Serverless functions stop after a few seconds, so sending happens in small
// batches: the dashboard calls /send until the broadcast reports DONE. Each batch
// stays under Telegram's ~30 messages per second limit.

const BATCH = 25;
const PAUSE_MS = 40;

const createBody = z.object({
  text: z.string().trim().min(1).max(4096),
  imageUrl: z.string().url().optional(),
  buttons: z
    .array(z.object({ label: z.string().min(1).max(64), url: z.string().url() }))
    .max(6)
    .optional(),
  tag: z.string().max(32).optional(),
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const broadcastRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: { id, userId: request.user.userId } });
  };

  const audience = (botId: string, tag?: string | null): Prisma.BotUserWhereInput => ({
    botId,
    blocked: false,
    ...(tag ? { tags: { has: tag } } : {}),
  });

  fastify.get('/broadcasts', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const [broadcasts, tagRows, everyone] = await Promise.all([
      fastify.prisma.broadcast.findMany({ where: { botId: bot.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      fastify.prisma.$queryRaw<{ tag: string; count: bigint }[]>`
        SELECT unnest(tags) AS tag, COUNT(*) AS count FROM "BotUser"
        WHERE "botId" = ${bot.id} AND blocked = false GROUP BY tag ORDER BY count DESC`,
      fastify.prisma.botUser.count({ where: audience(bot.id) }),
    ]);
    return reply.send({
      broadcasts,
      audiences: { everyone, tags: tagRows.map((t) => ({ tag: t.tag, count: Number(t.count) })) },
    });
  });

  fastify.post('/broadcasts', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = createBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid broadcast' });

    const total = await fastify.prisma.botUser.count({ where: audience(bot.id, body.data.tag) });
    if (!total) return reply.status(400).send({ error: 'Nobody to send to yet.' });

    const broadcast = await fastify.prisma.broadcast.create({
      data: {
        botId: bot.id,
        text: body.data.text,
        imageUrl: body.data.imageUrl,
        buttons: body.data.buttons ?? Prisma.JsonNull,
        tag: body.data.tag || null,
        total,
      },
    });
    return reply.status(201).send({ broadcast });
  });

  // Sends the next batch; call repeatedly until status is DONE
  fastify.post('/broadcasts/:bid/send', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { bid } = request.params as { bid: string };
    const broadcast = await fastify.prisma.broadcast.findFirst({ where: { id: bid, botId: bot.id } });
    if (!broadcast) return reply.status(404).send({ error: 'Broadcast not found' });
    if (broadcast.status === 'DONE') return reply.send({ broadcast });

    const recipients = await fastify.prisma.botUser.findMany({
      where: { ...audience(bot.id, broadcast.tag), ...(broadcast.cursor ? { id: { gt: broadcast.cursor } } : {}) },
      orderBy: { id: 'asc' },
      take: BATCH,
      select: { id: true, telegramUserId: true },
    });

    const token = decryptToken(bot.token);
    const buttons = (broadcast.buttons as { label: string; url: string }[] | null) ?? [];
    let sent = 0;
    let failed = 0;
    let cursor = broadcast.cursor;
    const message = {
      text: broadcast.text,
      imageUrl: broadcast.imageUrl ?? undefined,
      buttons: buttons.map((b) => ({ label: b.label, url: b.url })),
      keyboard: buttons.length ? ('inline' as const) : undefined,
    };
    for (const r of recipients) {
      let result = await sendFlowMessage(token, r.telegramUserId, message);
      if (!result.ok && result.errorCode === 429 && result.retryAfter && result.retryAfter <= 5) {
        // Rate limited: wait as told and retry once
        await sleep(result.retryAfter * 1000);
        result = await sendFlowMessage(token, r.telegramUserId, message);
      }
      if (result.ok) sent++;
      else {
        failed++;
        if (result.errorCode === 403) {
          await fastify.prisma.botUser.update({ where: { id: r.id }, data: { blocked: true } });
        }
      }
      cursor = r.id;
      await sleep(PAUSE_MS);
    }

    const done = recipients.length < BATCH;
    const updated = await fastify.prisma.broadcast.update({
      where: { id: broadcast.id },
      data: {
        sent: { increment: sent },
        failed: { increment: failed },
        cursor,
        ...(done ? { status: 'DONE' } : {}),
      },
    });
    return reply.send({ broadcast: updated });
  });
};

export default broadcastRoutes;
