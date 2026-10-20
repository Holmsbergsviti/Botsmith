import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';
import { audience, sendBroadcastBatch } from '../lib/broadcasting.js';
import { accessibleBot } from '../lib/access.js';
import { CONNECT_FIRST } from '../lib/botService.js';

// Broadcasts to everyone (or one tag), now or later, once or repeating.
// Mounted under /api/bots/:id. Sending happens in batches (see lib/broadcasting).

const createBody = z.object({
  text: z.string().trim().min(1).max(4096),
  imageUrl: z.string().url().optional(),
  buttons: z
    .array(z.object({ label: z.string().min(1).max(64), url: z.string().url() }))
    .max(6)
    .optional(),
  tag: z.string().max(32).optional(),
  // Send later (ISO time); omitted means now
  sendAt: z.string().datetime().optional(),
  repeat: z.enum(['DAILY', 'WEEKLY']).optional(),
});

const broadcastRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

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
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const body = createBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid broadcast' });

    const sendAt = body.data.sendAt ? new Date(body.data.sendAt) : null;
    const later = !!sendAt && sendAt.getTime() > Date.now() + 30_000;
    if (body.data.repeat && !later) {
      return reply.status(400).send({ error: 'Pick when the first message should go out.' });
    }

    const total = await fastify.prisma.botUser.count({ where: audience(bot.id, body.data.tag) });
    if (!total && !later) return reply.status(400).send({ error: 'Nobody to send to yet.' });

    const broadcast = await fastify.prisma.broadcast.create({
      data: {
        botId: bot.id,
        text: body.data.text,
        imageUrl: body.data.imageUrl,
        buttons: body.data.buttons ?? Prisma.JsonNull,
        tag: body.data.tag || null,
        total,
        ...(later ? { status: 'SCHEDULED', sendAt, repeat: body.data.repeat ?? null } : {}),
      },
    });
    return reply.status(201).send({ broadcast });
  });

  // Sends the next batch; call repeatedly until status is DONE
  fastify.post('/broadcasts/:bid/send', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const { bid } = request.params as { bid: string };
    const broadcast = await fastify.prisma.broadcast.findFirst({ where: { id: bid, botId: bot.id } });
    if (!broadcast) return reply.status(404).send({ error: 'Broadcast not found' });
    const updated = await sendBroadcastBatch(fastify, broadcast);
    return reply.send({ broadcast: updated });
  });

  // Cancel a scheduled or repeating broadcast (or stop one that is sending)
  fastify.post('/broadcasts/:bid/cancel', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { bid } = request.params as { bid: string };
    const result = await fastify.prisma.broadcast.updateMany({
      where: { id: bid, botId: bot.id, status: { in: ['SCHEDULED', 'SENDING'] } },
      data: { status: 'CANCELED' },
    });
    if (!result.count) return reply.status(400).send({ error: 'This broadcast already finished.' });
    return reply.send({ ok: true });
  });
};

export default broadcastRoutes;

