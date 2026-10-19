import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { deleteWebhook } from '../lib/telegram.js';
import { decryptToken, adminLinkCode } from '../lib/crypto.js';
import { BotError, activateBot, createBotForUser, pauseBot } from '../lib/botService.js';

const createBotSchema = z.object({
  token: z.string().trim().min(1, 'Bot token is required'),
  name: z.string().optional(),
});

const updateBotSchema = z.object({
  name: z.string().min(1).optional(),
  welcomeMessage: z.string().optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

const botRoutes: FastifyPluginAsync = async (fastify) => {
  // List user's bots
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const bots = await fastify.prisma.bot.findMany({
      where: { userId: request.user.userId },
      include: {
        _count: { select: { commands: true, botUsers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const botsWithStats = (bots as any[]).map((bot) => ({
      id: bot.id,
      name: bot.name,
      username: bot.username,
      avatarUrl: bot.avatarUrl,
      welcomeMessage: bot.welcomeMessage,
      isActive: bot.isActive,
      templateId: bot.templateId,
      createdAt: bot.createdAt,
      updatedAt: bot.updatedAt,
      commandCount: bot._count.commands,
      userCount: bot._count.botUsers,
    }));

    return reply.send({ bots: botsWithStats });
  });

  // Create a bot
  fastify.post('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const result = createBotSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }
    const { token, name } = result.data;

    let bot;
    try {
      bot = await createBotForUser(fastify, request.user.userId, token, { name });
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }

    return reply.status(201).send({
      bot: {
        id: bot.id,
        name: bot.name,
        username: bot.username,
        avatarUrl: bot.avatarUrl,
        welcomeMessage: bot.welcomeMessage,
        isActive: bot.isActive,
        createdAt: bot.createdAt,
      },
    });
  });

  // Get a single bot
  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id, userId: request.user.userId },
      include: {
        _count: { select: { commands: true, botUsers: true } },
      },
    });

    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    return reply.send({
      bot: {
        id: bot.id,
        name: bot.name,
        username: bot.username,
        avatarUrl: bot.avatarUrl,
        welcomeMessage: bot.welcomeMessage,
        isActive: bot.isActive,
        templateId: bot.templateId,
        createdAt: bot.createdAt,
        updatedAt: bot.updatedAt,
        commandCount: bot._count.commands,
        userCount: bot._count.botUsers,
        // Owner alerts: send "/admin <code>" to the bot from your own Telegram
        adminLinked: !!bot.adminChatId,
        adminLinkCode: adminLinkCode(bot.id),
      },
    });
  });

  // Stop sending owner alerts to the linked chat
  fastify.post('/:id/admin/unlink', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bot = await fastify.prisma.bot.findFirst({ where: { id, userId: request.user.userId } });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    await fastify.prisma.bot.update({ where: { id }, data: { adminChatId: null } });
    return reply.send({ ok: true });
  });

  // Update a bot
  fastify.patch('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = updateBotSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({ error: result.error.errors[0]?.message ?? 'Validation error' });
    }

    const bot = await fastify.prisma.bot.findFirst({
      where: { id, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const updated = await fastify.prisma.bot.update({
      where: { id },
      data: result.data,
    });

    return reply.send({
      bot: {
        id: updated.id,
        name: updated.name,
        username: updated.username,
        avatarUrl: updated.avatarUrl,
        welcomeMessage: updated.welcomeMessage,
        isActive: updated.isActive,
        updatedAt: updated.updatedAt,
      },
    });
  });

  // Delete a bot
  fastify.delete('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    // Clean up webhook if active
    if (bot.isActive) {
      try {
        const rawToken = decryptToken(bot.token);
        await deleteWebhook(rawToken);
      } catch (err) {
        fastify.log.warn({ err }, 'Failed to delete webhook on bot deletion');
      }
    }

    await fastify.prisma.bot.delete({ where: { id } });
    return reply.status(204).send();
  });

  // Activate bot (set webhook)
  fastify.post('/:id/activate', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    let updated;
    try {
      updated = await activateBot(fastify, bot);
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }

    return reply.send({ bot: { id: updated.id, isActive: updated.isActive } });
  });

  // Pause bot (delete webhook)
  fastify.post('/:id/pause', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: { id, userId: request.user.userId },
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    const updated = await pauseBot(fastify, bot);

    return reply.send({ bot: { id: updated.id, isActive: updated.isActive } });
  });
};

export default botRoutes;
