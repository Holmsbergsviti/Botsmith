import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { deleteWebhook } from '../lib/telegram.js';
import { decryptToken, adminLinkCode } from '../lib/crypto.js';
import { BotError, activateBot, createBotForUser, createPracticeBot, liveCopyOf, pauseBot, replaceKey } from '../lib/botService.js';
import { accessibleBot, accessibleBots } from '../lib/access.js';
import { botsWithBadKey, forgetKeyStatus } from '../lib/tokenHealth.js';
import { idleState, lastActivity } from '../lib/idle.js';
import { SEEN_AREAS, markSeen, newCounts } from '../lib/seen.js';
import { RESET_PARTS, dataSummary, resetData } from '../lib/resetData.js';
import { goLive } from '../lib/goLive.js';
import { syncProfile } from '../lib/botProfile.js';
import { managerInfo, newBotLink, startPending, suggestUsername, validUsername } from '../lib/managedBots.js';

const createBotSchema = z.object({
  token: z.string().trim().min(1, 'Bot token is required'),
  name: z.string().optional(),
});

const updateBotSchema = z.object({
  name: z.string().min(1).optional(),
  welcomeMessage: z.string().optional(),
  avatarUrl: z.string().url().optional().nullable(),
  // What Telegram shows in the empty chat (512) and on the profile (120); empty puts Telegram's own text back
  description: z.string().trim().max(512).optional(),
  shortDescription: z.string().trim().max(120).optional(),
});

const botRoutes: FastifyPluginAsync = async (fastify) => {
  // List user's bots
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const bots = await fastify.prisma.bot.findMany({
      where: accessibleBots(request.user.userId),
      include: {
        _count: { select: { commands: true, botUsers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const badKey = await botsWithBadKey(bots);
    const news = await newCounts(fastify, request.user.userId, bots.map((b) => b.id));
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
      // Shared with you by another account
      shared: bot.userId !== request.user.userId,
      // A second copy of a Telegram bot that's also in Botsmith elsewhere (added before bots were shared)
      duplicate: !bot.telegramBotId && !bot.isDemo,
      // A practice bot, not connected to Telegram yet
      practice: bot.isDemo,
      // Telegram no longer accepts this bot's key (revoked or changed in @BotFather)
      keyProblem: badKey.has(bot.id),
      // Paused by Botsmith because nobody used it for a month (Free plan); Activate restarts it
      autoPaused: !!bot.autoPausedAt && !bot.isActive,
      // New since this person last opened Submissions and Inbox
      news: news.get(bot.id) ?? { submissions: 0, inbox: 0 },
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
    let joined;
    try {
      ({ bot, joined } = await createBotForUser(fastify, request.user.userId, token, { name }));
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }

    return reply.status(joined ? 200 : 201).send({
      // The bot was already in Botsmith under another account; you now share it
      joined,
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
      where: accessibleBot(id, request.user.userId),
      include: {
        _count: { select: { commands: true, botUsers: true, members: true } },
        user: { select: { plan: true } },
      },
    });

    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }
    const live = await liveCopyOf(fastify, bot);
    const badKey = await botsWithBadKey([bot]);
    const news = (await newCounts(fastify, request.user.userId, [bot.id])).get(bot.id);
    // A running Free bot that is close to being paused for inactivity: when it will be
    let pausesAt: Date | null = null;
    if (bot.isActive && !bot.isDemo && bot.user.plan === 'FREE') {
      const idle = idleState(await lastActivity(fastify, bot.id));
      if (idle.state !== 'active') pausesAt = idle.pausesAt;
    }

    return reply.send({
      bot: {
        id: bot.id,
        name: bot.name,
        username: bot.username,
        avatarUrl: bot.avatarUrl,
        welcomeMessage: bot.welcomeMessage,
        description: bot.description,
        shortDescription: bot.shortDescription,
        isActive: bot.isActive,
        templateId: bot.templateId,
        createdAt: bot.createdAt,
        updatedAt: bot.updatedAt,
        commandCount: bot._count.commands,
        userCount: bot._count.botUsers,
        // Owner alerts: send "/admin <code>" to the bot from your own Telegram
        adminLinked: !!bot.adminChatId,
        adminLinkCode: adminLinkCode(bot.id),
        shared: bot.userId !== request.user.userId,
        practice: bot.isDemo,
        keyProblem: badKey.has(bot.id),
        autoPaused: !!bot.autoPausedAt && !bot.isActive,
        pausesAt,
        news: news ?? { submissions: 0, inbox: 0 },
        memberCount: bot._count.members,
        // This is a second copy of a Telegram bot that's in Botsmith elsewhere
        duplicateOf: live ? { id: live.id, name: live.name, yours: live.userId === request.user.userId } : null,
      },
    });
  });

  // What a reset would clear, so the dialog can show real numbers
  fastify.get('/:id/data', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId), select: { id: true } });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    return reply.send({ data: await dataSummary(fastify, bot.id) });
  });

  // Start fresh: clear submissions, chats and people, and/or statistics collected so far. Owner only.
  fastify.post('/:id/reset', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = z.object({ parts: z.array(z.enum(RESET_PARTS)).min(1) }).safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Choose what to clear' });
    const bot = await fastify.prisma.bot.findFirst({ where: { id, userId: request.user.userId }, select: { id: true } });
    if (!bot) return reply.status(404).send({ error: 'Only the owner of a bot can clear its data' });
    return reply.send({ cleared: await resetData(fastify, bot.id, body.data.parts) });
  });

  // The person opened Inbox or Submissions: what's there now stops counting as new
  fastify.post('/:id/seen', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = z.object({ area: z.enum(SEEN_AREAS) }).safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: 'Unknown area' });
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId), select: { id: true } });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    await markSeen(fastify, request.user.userId, bot.id, body.data.area);
    return reply.send({ ok: true });
  });

  // Replace the key after it was revoked or changed in @BotFather. It must be the same Telegram bot.
  fastify.post('/:id/key', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = z.object({ token: z.string().trim().min(1, 'Paste the new key from @BotFather') }).safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.errors[0]?.message ?? 'Paste the new key' });
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    try {
      const updated = await replaceKey(fastify, bot, body.data.token);
      forgetKeyStatus(bot.id);
      return reply.send({ bot: { id: updated.id, username: updated.username, isActive: updated.isActive } });
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }
  });

  // Stop sending owner alerts to the linked chat
  fastify.post('/:id/admin/unlink', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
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
      where: accessibleBot(id, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    // An empty text means "Telegram's own", kept as nothing
    const { description, shortDescription, ...rest } = result.data;
    const updated = await fastify.prisma.bot.update({
      where: { id },
      data: {
        ...rest,
        ...(description !== undefined ? { description: description || null } : null),
        ...(shortDescription !== undefined ? { shortDescription: shortDescription || null } : null),
      },
    });

    // A live bot gets the change in Telegram at once; a draft sends it when it goes live
    let warning: string | undefined;
    if (!updated.isDemo) {
      const problems = await syncProfile(decryptToken(updated.token), {
        ...(result.data.name !== undefined && result.data.name !== bot.name ? { name: result.data.name } : null),
        ...(description !== undefined && (description || null) !== bot.description ? { description } : null),
        ...(shortDescription !== undefined && (shortDescription || null) !== bot.shortDescription ? { shortDescription } : null),
        ...(result.data.avatarUrl !== undefined && (result.data.avatarUrl || null) !== (bot.avatarUrl || null) ? { photoUrl: result.data.avatarUrl || null } : null),
      });
      if (problems.length) warning = `Saved, but Telegram did not take: ${problems.join('; ')}`;
    }

    return reply.send({
      bot: {
        id: updated.id,
        name: updated.name,
        username: updated.username,
        avatarUrl: updated.avatarUrl,
        welcomeMessage: updated.welcomeMessage,
        description: updated.description,
        shortDescription: updated.shortDescription,
        isActive: updated.isActive,
        updatedAt: updated.updatedAt,
      },
      warning,
    });
  });

  // Delete a bot
  fastify.delete('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: accessibleBot(id, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    // Someone it was shared with only removes it from their own account
    if (bot.userId !== request.user.userId) {
      await fastify.prisma.botMember.deleteMany({ where: { botId: bot.id, userId: request.user.userId } });
      return reply.status(204).send();
    }

    // Clean up webhook if active (unless this is a duplicate copy: the webhook belongs to the live one)
    if (bot.isActive && bot.telegramBotId) {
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

  // Try Botsmith without a Telegram bot: a practice bot to build and test
  fastify.post('/practice', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const body = z.object({ name: z.string().trim().min(1).max(64).optional() }).safeParse(request.body ?? {});
    try {
      const bot = await createPracticeBot(fastify, request.user.userId, body.success ? body.data.name : undefined);
      return reply.status(201).send({ bot: { id: bot.id, name: bot.name, practice: true } });
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }
  });

  // Connect a practice bot to a real Telegram bot, then put it live
  fastify.post('/:id/connect', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = z.object({ token: z.string().trim().min(1, 'Paste the token from @BotFather'), startFresh: z.boolean().optional() }).safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.errors[0]?.message ?? 'Paste the token' });
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    try {
      const connected = await goLive(fastify, bot, body.data.token, !!body.data.startFresh);
      return reply.send({ bot: { id: connected.id, username: connected.username, isActive: connected.isActive } });
    } catch (err) {
      if (err instanceof BotError) return reply.status(err.status).send({ error: err.message });
      throw err;
    }
  });

  // "Create my bot in Telegram": a link that asks the Botsmith bot to create a bot for this person. The bot is
  // theirs; it goes live on this draft once they confirm in Telegram (see claimManagedBot).
  fastify.post('/:id/managed-link', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = z.object({ username: z.string().trim().max(40).optional(), startFresh: z.boolean().optional() }).safeParse(request.body ?? {});
    if (!body.success) return reply.status(400).send({ error: 'Invalid request' });
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    if (!bot.isDemo) return reply.status(400).send({ error: 'This bot is already connected to Telegram.' });
    const manager = await managerInfo();
    if (!manager.managed || !manager.username) {
      return reply.status(503).send({ error: 'Creating the bot for you is not available right now. Use the BotFather steps instead.' });
    }
    const wanted = body.data.username?.replace(/^@/, '');
    if (wanted && !validUsername(wanted)) {
      return reply.status(400).send({ error: 'A bot username has 5 to 32 letters, digits or underscores, starts with a letter and ends in "bot".' });
    }
    const username = wanted || suggestUsername(bot.name);
    await startPending(fastify.prisma, bot.id, username, body.data.startFresh ?? false);
    return reply.send({ url: newBotLink(manager.username, username, bot.name), username, name: bot.name });
  });

  // A duplicate copy: join the live copy of the same Telegram bot and delete this one
  fastify.post('/:id/merge', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bot = await fastify.prisma.bot.findFirst({ where: { id, userId: request.user.userId } });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });
    const live = await liveCopyOf(fastify, bot);
    if (!live) return reply.status(400).send({ error: 'This bot is not a duplicate.' });
    if (live.userId !== request.user.userId) {
      await fastify.prisma.botMember.upsert({
        where: { botId_userId: { botId: live.id, userId: request.user.userId } },
        update: {},
        create: { botId: live.id, userId: request.user.userId },
      });
    }
    await fastify.prisma.bot.delete({ where: { id: bot.id } });
    return reply.send({ bot: { id: live.id } });
  });

  // Activate bot (set webhook)
  fastify.post('/:id/activate', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const bot = await fastify.prisma.bot.findFirst({
      where: accessibleBot(id, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    if (await liveCopyOf(fastify, bot)) {
      return reply.status(409).send({ error: 'This is a second copy of a bot that is already in Botsmith. Use the shared copy instead.' });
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
      where: accessibleBot(id, request.user.userId),
    });
    if (!bot) {
      return reply.status(404).send({ error: 'Bot not found' });
    }

    if (await liveCopyOf(fastify, bot)) {
      return reply.status(409).send({ error: 'This is a second copy of a bot that is already in Botsmith. Use the shared copy instead.' });
    }
    const updated = await pauseBot(fastify, bot);

    return reply.send({ bot: { id: updated.id, isActive: updated.isActive } });
  });
};

export default botRoutes;
