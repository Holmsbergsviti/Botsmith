import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getMe, setWebhook, deleteWebhook } from '../lib/telegram.js';
import crypto from 'crypto';
import { PLANS } from '../lib/plans.js';
import { encryptToken, decryptToken, adminLinkCode } from '../lib/crypto.js';

const createBotSchema = z.object({
  token: z.string().min(1, 'Bot token is required'),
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

    // MVP: 1 bot per user
    const owner = await fastify.prisma.user.findUnique({ where: { id: request.user.userId }, select: { plan: true } });
    const plan = owner?.plan ?? 'GUEST';
    const existingCount = await fastify.prisma.bot.count({
      where: { userId: request.user.userId },
    });
    if (existingCount >= PLANS[plan].bots) {
      return reply.status(400).send({
        error: `Your ${PLANS[plan].name} plan allows ${PLANS[plan].bots} bot${PLANS[plan].bots === 1 ? '' : 's'}. Upgrade on your Account page to add more.`,
      });
    }

    // Validate token via Telegram
    let botInfo;
    try {
      botInfo = await getMe(token);
    } catch (err) {
      return reply.status(400).send({ error: 'Invalid bot token. Please check and try again.' });
    }

    if (!botInfo.is_bot) {
      return reply.status(400).send({ error: 'Provided token does not belong to a bot.' });
    }

    const encryptedToken = encryptToken(token);

    const bot = await fastify.prisma.bot.create({
      data: {
        userId: request.user.userId,
        token: encryptedToken,
        name: name ?? botInfo.first_name,
        username: botInfo.username,
        isActive: false,
      },
    });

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

    const apiUrl = process.env.API_URL;
    if (!apiUrl) {
      return reply.status(500).send({ error: 'API_URL is not configured' });
    }

    // Fresh secret on every activation; the webhook rejects calls without it
    const webhookSecret = crypto.randomBytes(32).toString('hex');
    try {
      const rawToken = decryptToken(bot.token);
      const webhookUrl = `${apiUrl}/webhook/${bot.id}`;
      await setWebhook(rawToken, webhookUrl, webhookSecret);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to set webhook';
      return reply.status(400).send({ error: message });
    }

    const updated = await fastify.prisma.bot.update({
      where: { id },
      data: { isActive: true, webhookSecret },
    });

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

    try {
      const rawToken = decryptToken(bot.token);
      await deleteWebhook(rawToken);
    } catch (err) {
      fastify.log.warn({ err }, 'deleteWebhook error (non-fatal)');
    }

    const updated = await fastify.prisma.bot.update({
      where: { id },
      data: { isActive: false },
    });

    return reply.send({ bot: { id: updated.id, isActive: updated.isActive } });
  });
};

export default botRoutes;
