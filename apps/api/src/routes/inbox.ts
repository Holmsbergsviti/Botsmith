import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { decryptToken } from '../lib/crypto.js';
import { loadPublishedFlow } from '../lib/runtime.js';
import { sendFlowMessage } from '../lib/telegram.js';
import { accessibleBot } from '../lib/access.js';
import { CONNECT_FIRST } from '../lib/botService.js';

// Live chat: owners read conversations and reply as a person. Mounted under /api/bots/:id

const replyBody = z.object({ text: z.string().trim().min(1).max(4096) });

const inboxRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  /** Ids of blocks where the bot is paused for a person (Talk to a human). */
  const humanBlockIds = async (botId: string) => {
    const flow = await loadPublishedFlow(fastify, botId);
    return new Set(flow?.nodes.filter((n) => n.type === 'human').map((n) => n.id) ?? []);
  };

  // People who wrote to the bot, most recent conversation first
  fastify.get('/conversations', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const latest = await fastify.prisma.message.groupBy({
      by: ['botUserId'],
      where: { botId: bot.id, botUserId: { not: null } },
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: 'desc' } },
      take: 100,
    });
    const ids = latest.map((l) => l.botUserId!);
    const [users, sessions, lastMessages, waiting] = await Promise.all([
      fastify.prisma.botUser.findMany({ where: { id: { in: ids } } }),
      fastify.prisma.session.findMany({ where: { botUserId: { in: ids } }, select: { botUserId: true, nodeId: true } }),
      Promise.all(
        ids.map((botUserId) =>
          fastify.prisma.message.findFirst({ where: { botId: bot.id, botUserId }, orderBy: { createdAt: 'desc' } }),
        ),
      ),
      humanBlockIds(bot.id),
    ]);
    const userById = new Map(users.map((u) => [u.id, u]));
    const nodeByUser = new Map(sessions.map((s) => [s.botUserId, s.nodeId]));

    const conversations = ids.map((botUserId, i) => {
      const u = userById.get(botUserId)!;
      const nodeId = nodeByUser.get(botUserId);
      return {
        botUserId,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Unknown',
        username: u.username,
        tags: u.tags,
        blocked: u.blocked,
        // Waiting for a person: the flow handed this chat over
        needsHuman: !!nodeId && waiting.has(nodeId),
        lastMessage: lastMessages[i] && {
          text: lastMessages[i]!.text,
          direction: lastMessages[i]!.direction,
          createdAt: lastMessages[i]!.createdAt,
        },
      };
    });
    return reply.send({ conversations });
  });

  fastify.get('/conversations/:botUserId', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { botUserId } = request.params as { botUserId: string };
    const user = await fastify.prisma.botUser.findFirst({ where: { id: botUserId, botId: bot.id } });
    if (!user) return reply.status(404).send({ error: 'Conversation not found' });

    const messages = await fastify.prisma.message.findMany({
      where: { botId: bot.id, botUserId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, direction: true, text: true, byOperator: true, createdAt: true },
    });
    const session = await fastify.prisma.session.findUnique({ where: { botUserId } });
    const waiting = await humanBlockIds(bot.id);
    return reply.send({
      user: {
        botUserId: user.id,
        name: [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Unknown',
        username: user.username,
        tags: user.tags,
        blocked: user.blocked,
        firstSeenAt: user.firstSeenAt,
        needsHuman: !!session?.nodeId && waiting.has(session.nodeId),
      },
      messages: messages.reverse(),
    });
  });

  // Reply as a person
  fastify.post('/conversations/:botUserId/reply', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (bot.isDemo) return reply.status(400).send({ error: CONNECT_FIRST });
    const { botUserId } = request.params as { botUserId: string };
    const body = replyBody.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Write a message first' });
    const user = await fastify.prisma.botUser.findFirst({ where: { id: botUserId, botId: bot.id } });
    if (!user) return reply.status(404).send({ error: 'Conversation not found' });

    // Private chats share the person's Telegram id
    const result = await sendFlowMessage(decryptToken(bot.token), user.telegramUserId, { text: body.data.text });
    if (!result.ok) {
      if (result.errorCode === 403) {
        await fastify.prisma.botUser.update({ where: { id: user.id }, data: { blocked: true } });
        return reply.status(400).send({ error: 'This person blocked the bot, so the message was not delivered.' });
      }
      return reply.status(502).send({ error: 'Telegram did not accept the message. Try again.' });
    }
    const message = await fastify.prisma.message.create({
      data: { botId: bot.id, botUserId: user.id, direction: 'OUT', text: body.data.text, byOperator: true },
      select: { id: true, direction: true, text: true, byOperator: true, createdAt: true },
    });
    return reply.send({ message });
  });

  // Hand the chat back to the bot (clears a Talk to a human pause)
  fastify.post('/conversations/:botUserId/resume', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { botUserId } = request.params as { botUserId: string };
    const user = await fastify.prisma.botUser.findFirst({ where: { id: botUserId, botId: bot.id } });
    if (!user) return reply.status(404).send({ error: 'Conversation not found' });
    await fastify.prisma.session.updateMany({ where: { botUserId: user.id }, data: { nodeId: null } });
    return reply.send({ ok: true });
  });
};

export default inboxRoutes;
