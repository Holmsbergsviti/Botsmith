import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { decryptToken } from '../lib/crypto.js';
import { cancelGiveaway, drawGiveaway, postGiveaway } from '../lib/giveaways.js';
import { accessibleBot } from '../lib/access.js';
import { CONNECT_FIRST } from '../lib/botService.js';

// Giveaways and the referral leaderboard. Mounted under /api/bots/:id

const giveawayBody = z.object({
  chatId: z.string(),
  prize: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1500).optional(),
  winnersCount: z.number().int().min(1).max(100),
  endsAt: z.string().datetime(),
});

const growthRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/giveaways', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const giveaways = await fastify.prisma.giveaway.findMany({
      where: { botId: bot.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { chat: { select: { title: true } }, _count: { select: { entries: true } } },
    });
    return reply.send({ giveaways });
  });

  fastify.post('/giveaways', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const body = giveawayBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid giveaway' });
    const chat = await fastify.prisma.telegramChat.findFirst({ where: { id: body.data.chatId, botId: bot.id, isAdmin: true } });
    if (!chat) return reply.status(404).send({ error: 'Channel not found' });
    const endsAt = new Date(body.data.endsAt);
    if (endsAt.getTime() < Date.now() + 60_000) return reply.status(400).send({ error: 'Pick an end time in the future.' });

    const giveaway = await fastify.prisma.giveaway.create({
      data: {
        botId: bot.id,
        chatId: chat.id,
        prize: body.data.prize,
        description: body.data.description || null,
        winnersCount: body.data.winnersCount,
        endsAt,
      },
    });
    try {
      return reply.status(201).send({ giveaway: await postGiveaway(fastify, decryptToken(bot.token), giveaway, chat) });
    } catch (err) {
      await fastify.prisma.giveaway.delete({ where: { id: giveaway.id } });
      const message = err instanceof Error ? err.message : 'unknown error';
      return reply.status(400).send({ error: `Telegram refused the post: ${message}` });
    }
  });

  // Draw now instead of waiting for the end time
  fastify.post('/giveaways/:gid/end', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { gid } = request.params as { gid: string };
    const giveaway = await fastify.prisma.giveaway.findFirst({ where: { id: gid, botId: bot.id } });
    if (!giveaway) return reply.status(404).send({ error: 'Giveaway not found' });
    const winners = await drawGiveaway(fastify, giveaway.id);
    if (!winners) return reply.status(400).send({ error: 'This giveaway has already ended.' });
    return reply.send({ winners });
  });

  fastify.post('/giveaways/:gid/cancel', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { gid } = request.params as { gid: string };
    if (!(await cancelGiveaway(fastify, bot.id, gid))) return reply.status(400).send({ error: 'This giveaway has already ended.' });
    return reply.send({ ok: true });
  });

  // People who invited the most others with their referral link
  fastify.get('/referrals', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const [top, total] = await Promise.all([
      fastify.prisma.botUser.findMany({
        where: { botId: bot.id, referrals: { some: {} } },
        select: { id: true, firstName: true, lastName: true, username: true, _count: { select: { referrals: true } } },
        orderBy: { referrals: { _count: 'desc' } },
        take: 20,
      }),
      fastify.prisma.botUser.count({ where: { botId: bot.id, referredById: { not: null } } }),
    ]);
    return reply.send({
      total,
      leaders: top.map((u) => ({
        id: u.id,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || (u.username ? `@${u.username}` : 'Someone'),
        username: u.username,
        invited: u._count.referrals,
      })),
    });
  });
};

export default growthRoutes;
