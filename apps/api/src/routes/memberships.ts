import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { decryptToken } from '../lib/crypto.js';
import { botApi } from '../lib/telegram.js';
import { accessibleBot } from '../lib/access.js';

// Paying members from Membership blocks. Mounted under /api/bots/:id

const membershipRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/memberships', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const rows = await fastify.prisma.membership.findMany({
      where: { botId: bot.id },
      orderBy: [{ status: 'asc' }, { expiresAt: 'desc' }],
      take: 200,
      include: { botUser: { select: { firstName: true, lastName: true, username: true } } },
    });
    const active = rows.filter((m) => m.status === 'ACTIVE');
    return reply.send({
      summary: { active: active.length, starsPerMonth: active.reduce((sum, m) => sum + m.amount, 0) },
      memberships: rows.map((m) => ({
        id: m.id,
        title: m.title,
        amount: m.amount,
        status: m.status,
        renews: m.renews,
        expiresAt: m.expiresAt,
        createdAt: m.createdAt,
        name: [m.botUser.firstName, m.botUser.lastName].filter(Boolean).join(' ') || 'Someone',
        username: m.botUser.username,
      })),
    });
  });

  // Stop renewing someone's subscription; they keep access until the paid month ends
  fastify.post('/memberships/:mid/cancel', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { mid } = request.params as { mid: string };
    const membership = await fastify.prisma.membership.findFirst({
      where: { id: mid, botId: bot.id, status: 'ACTIVE' },
      include: { botUser: true },
    });
    if (!membership) return reply.status(404).send({ error: 'This membership has already ended.' });
    try {
      await botApi(decryptToken(bot.token), 'editUserStarSubscription', {
        user_id: Number(membership.botUser.telegramUserId),
        telegram_payment_charge_id: membership.chargeId,
        is_canceled: true,
      });
    } catch (err) {
      return reply.status(400).send({ error: `Telegram refused: ${err instanceof Error ? err.message : 'unknown error'}` });
    }
    await fastify.prisma.membership.update({ where: { id: membership.id }, data: { renews: false } });
    return reply.send({ ok: true, endsAt: membership.expiresAt });
  });
};

export default membershipRoutes;
