import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

// The account inbox. Mounted under /api/notifications

const readBody = z.object({ ids: z.array(z.string()).max(200).optional() });

const notificationRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const userId = request.user.userId;
    const [notifications, unread] = await Promise.all([
      fastify.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      fastify.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return reply.send({
      unread,
      notifications: notifications.map((n) => ({ id: n.id, kind: n.kind, data: n.data, link: n.link, createdAt: n.createdAt, readAt: n.readAt })),
    });
  });

  // Mark some (ids) or all of them as read
  fastify.post('/read', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const body = readBody.safeParse(request.body ?? {});
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    await fastify.prisma.notification.updateMany({
      where: { userId: request.user.userId, readAt: null, ...(body.data.ids ? { id: { in: body.data.ids } } : {}) },
      data: { readAt: new Date() },
    });
    return reply.send({ ok: true });
  });
};

export default notificationRoutes;
