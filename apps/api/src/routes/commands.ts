import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@hob/db';

const createCommandSchema = z.object({
  trigger: z.string().regex(/^\/[a-zA-Z0-9_]+$/, 'Trigger must start with / and contain only letters, numbers, and underscores'),
  responseText: z.string().min(1, 'Response text is required'),
  replyMarkup: z.unknown().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

const updateCommandSchema = z.object({
  trigger: z.string().regex(/^\/[a-zA-Z0-9_]+$/).optional(),
  responseText: z.string().min(1).optional(),
  replyMarkup: z.unknown().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

const commandRoutes: FastifyPluginAsync = async (fastify) => {
  // List commands for a bot
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id: botId, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const commands = await fastify.prisma.command.findMany({
      where: { botId },
      orderBy: { sortOrder: 'asc' },
    });

    return reply.send({ commands });
  });

  // Create a command
  fastify.post('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id: botId, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const result = createCommandSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { trigger, responseText, replyMarkup, sortOrder } = result.data;

    const existing = await fastify.prisma.command.findUnique({
      where: { botId_trigger: { botId, trigger } },
    });
    if (existing) {
      return reply.status(409).send({ error: `Command ${trigger} already exists for this bot` });
    }

    const command = await fastify.prisma.command.create({
      data: {
        botId,
        trigger,
        responseText,
        replyMarkup: (replyMarkup ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        sortOrder: sortOrder ?? 0,
      },
    });

    return reply.status(201).send({ command });
  });

  // Get a single command
  fastify.get('/:cid', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId, cid } = request.params as { id: string; cid: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id: botId, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const command = await fastify.prisma.command.findFirst({
      where: { id: cid, botId },
    });
    if (!command) {
      return reply.status(404).send({ error: 'Command not found' });
    }

    return reply.send({ command });
  });

  // Update a command
  fastify.patch('/:cid', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId, cid } = request.params as { id: string; cid: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id: botId, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const command = await fastify.prisma.command.findFirst({
      where: { id: cid, botId },
    });
    if (!command) {
      return reply.status(404).send({ error: 'Command not found' });
    }

    const result = updateCommandSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }

    // Check trigger uniqueness if changing
    if (result.data.trigger && result.data.trigger !== command.trigger) {
      const existing = await fastify.prisma.command.findUnique({
        where: { botId_trigger: { botId, trigger: result.data.trigger } },
      });
      if (existing) {
        return reply.status(409).send({ error: `Command ${result.data.trigger} already exists` });
      }
    }

    const updated = await fastify.prisma.command.update({
      where: { id: cid },
      data: {
        ...result.data,
        replyMarkup:
          result.data.replyMarkup === undefined
            ? undefined
            : ((result.data.replyMarkup ?? Prisma.JsonNull) as Prisma.InputJsonValue),
      },
    });

    return reply.send({ command: updated });
  });

  // Delete a command
  fastify.delete('/:cid', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id: botId, cid } = request.params as { id: string; cid: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id: botId, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const command = await fastify.prisma.command.findFirst({
      where: { id: cid, botId },
    });
    if (!command) {
      return reply.status(404).send({ error: 'Command not found' });
    }

    await fastify.prisma.command.delete({ where: { id: cid } });
    return reply.status(204).send();
  });
};

export default commandRoutes;
