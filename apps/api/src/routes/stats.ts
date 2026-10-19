import { FastifyPluginAsync } from 'fastify';
import { accessibleBot } from '../lib/access.js';

const statsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/:id/stats', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: accessibleBot(id, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const totalUsers = await fastify.prisma.botUser.count({ where: { botId: id } });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    const messagesToday = await fastify.prisma.message.count({
      where: { botId: id, createdAt: { gte: todayStart } },
    });

    const messagesThisWeek = await fastify.prisma.message.count({
      where: { botId: id, createdAt: { gte: weekStart } },
    });

    return reply.send({ totalUsers, messagesToday, messagesThisWeek });
  });
};

export default statsRoutes;
