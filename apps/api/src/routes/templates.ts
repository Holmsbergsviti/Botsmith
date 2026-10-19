import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { accessibleBot } from '../lib/access.js';

const templateRoutes: FastifyPluginAsync = async (fastify) => {
  // List all templates
  fastify.get('/', async (_request, reply) => {
    const templates = await fastify.prisma.template.findMany({
      include: { commands: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { name: 'asc' },
    });
    return reply.send({ templates });
  });
};

// Mounted under /api/bots. Kept separate from templateRoutes so the template
// list (GET /) isn't registered twice, which clashed with GET /api/bots.
export const applyTemplateRoutes: FastifyPluginAsync = async (fastify) => {
  // Apply a template to a bot
  fastify.post('/:id/apply-template', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId } = request.params as { id: string };
    const body = z.object({ templateId: z.string() }).safeParse(request.body);

    if (!body.success) {
      return reply.status(400).send({ error: 'templateId is required' });
    }

    const bot = await fastify.prisma.bot.findFirst({
      where: accessibleBot(botId, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const template = await fastify.prisma.template.findUnique({
      where: { id: body.data.templateId },
      include: { commands: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!template) {
      return reply.status(404).send({ error: 'Template not found' });
    }

    // Wipe existing commands and apply template in a transaction
    await fastify.prisma.$transaction([
      fastify.prisma.command.deleteMany({ where: { botId } }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...(template.commands as any[]).map((tc) =>
        fastify.prisma.command.create({
          data: {
            botId,
            trigger: tc.trigger,
            responseText: tc.responseText,
            replyMarkup: tc.replyMarkup ?? null,
            sortOrder: tc.sortOrder,
          },
        }),
      ),
      fastify.prisma.bot.update({
        where: { id: botId },
        data: { templateId: template.id },
      }),
    ]);

    const commands = await fastify.prisma.command.findMany({
      where: { botId },
      orderBy: { sortOrder: 'asc' },
    });

    return reply.send({ commands, template: { id: template.id, name: template.name } });
  });
};

export default templateRoutes;
