import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { groupSettingsSchema, readGroupSettings } from '@hob/flow';
import { activateBot } from '../lib/botService.js';
import { accessibleBot } from '../lib/access.js';

// Groups the bot moderates (and channels, for join requests) and their settings. Mounted under /api/bots/:id

const groupRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/groups', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const chats = await fastify.prisma.telegramChat.findMany({
      where: { botId: bot.id, type: { in: ['group', 'supergroup', 'channel'] } },
      orderBy: { addedAt: 'asc' },
      include: { warnings: { where: { count: { gt: 0 } }, orderBy: { count: 'desc' }, take: 20 } },
    });
    return reply.send({
      groups: chats.map((c) => ({ ...c, settings: readGroupSettings(c.settings) })),
    });
  });

  fastify.put('/groups/:chatId/settings', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const { chatId } = request.params as { chatId: string };
    const body = groupSettingsSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.issues[0]?.message ?? 'Invalid settings' });
    const result = await fastify.prisma.telegramChat.updateMany({
      where: { id: chatId, botId: bot.id },
      data: { settings: body.data },
    });
    if (!result.count) return reply.status(404).send({ error: 'Group not found' });
    // Older bots were registered without join-request updates; register again to receive them
    if (body.data.joinRequests.autoApprove || body.data.joinRequests.message) {
      if (bot.isActive) await activateBot(fastify, bot).catch(() => undefined);
    }
    return reply.send({ settings: body.data });
  });
};

export default groupRoutes;
