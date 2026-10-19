import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { inlineItemsSchema } from '@hob/flow';
import { activateBot } from '../lib/botService.js';
import { readInlineItems } from '../lib/inline.js';
import { accessibleBot } from '../lib/access.js';

// Inline mode answers. Mounted under /api/bots/:id

const inlineRoutes: FastifyPluginAsync = async (fastify) => {
  const ownedBot = (request: FastifyRequest) => {
    const { id } = request.params as { id: string };
    return fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
  };

  fastify.get('/inline', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    return reply.send({ items: readInlineItems(bot.inlineItems) });
  });

  fastify.put('/inline', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const bot = await ownedBot(request);
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const body = inlineItemsSchema.safeParse((request.body as { items?: unknown })?.items);
    if (!body.success) {
      const issue = body.error.issues[0];
      return reply.status(400).send({ error: issue ? `${issue.path.slice(1).join(' ')}: ${issue.message}`.trim() : 'Invalid answers' });
    }
    await fastify.prisma.bot.update({ where: { id: bot.id }, data: { inlineItems: body.data } });
    // Bots registered before inline mode existed need their webhook updated to receive inline queries
    if (bot.isActive && !bot.inlineItems) await activateBot(fastify, bot).catch(() => undefined);
    return reply.send({ items: body.data });
  });
};

export default inlineRoutes;
