import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import type { Bot } from '@hob/db';
import { planInfo } from './plans.js';
import { clearNotice } from './notices.js';
import { decryptToken, encryptToken } from './crypto.js';
import { deleteWebhook, getMe, isBotToken, setWebhook } from './telegram.js';

// Bot lifecycle shared by the dashboard API and the Botsmith builder bot in Telegram.

/** An error whose message is safe to show the user, with the HTTP status to use. */
export class BotError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Telegram's id for a bot: the digits before ":" in its token. */
export const telegramIdFromToken = (token: string) => token.split(':')[0]!;

/**
 * Adds a Telegram bot to an account. One Telegram bot is one Botsmith bot: if it's
 * already in Botsmith under another account, this account joins it (having the token
 * means they control the bot anyway), so everyone edits the same flow and app.
 */
export async function createBotForUser(
  fastify: FastifyInstance,
  userId: string,
  token: string,
  options: { name?: string; adminChatId?: string } = {},
): Promise<{ bot: Bot; joined: boolean }> {
  if (!isBotToken(token)) throw new BotError('That doesn\'t look like a bot token. Copy it again from @BotFather.');
  const telegramBotId = telegramIdFromToken(token);

  const existing = await fastify.prisma.bot.findUnique({ where: { telegramBotId }, include: { members: { select: { userId: true } } } });
  if (existing) {
    // Check the token really works before granting access
    try {
      await getMe(token);
    } catch {
      throw new BotError('Invalid bot token. Please check and try again.');
    }
    const inAccount = existing.userId === userId || existing.members.some((m) => m.userId === userId);
    if (inAccount) throw new BotError('This bot is already in your account.', 409);
    await fastify.prisma.botMember.create({ data: { botId: existing.id, userId } });
    // Keep the newest token, in case it was regenerated in @BotFather
    const bot = await fastify.prisma.bot.update({ where: { id: existing.id }, data: { token: encryptToken(token) } });
    return { bot, joined: true };
  }

  const owner = await fastify.prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  const plan = planInfo(owner?.plan);
  const existingCount = await fastify.prisma.bot.count({ where: { userId } });
  if (plan.bots !== null && existingCount >= plan.bots) {
    throw new BotError(
      `Your ${plan.name} plan allows ${plan.bots} bot${plan.bots === 1 ? '' : 's'}. Upgrade on your Account page to add more.`,
    );
  }

  let botInfo;
  try {
    botInfo = await getMe(token);
  } catch {
    throw new BotError('Invalid bot token. Please check and try again.');
  }
  if (!botInfo.is_bot) throw new BotError('Provided token does not belong to a bot.');

  const bot = await fastify.prisma.bot.create({
    data: {
      userId,
      token: encryptToken(token),
      telegramBotId,
      name: options.name ?? botInfo.first_name,
      username: botInfo.username,
      isActive: false,
      adminChatId: options.adminChatId,
    },
  });
  return { bot, joined: false };
}

/**
 * Bots added before telegramBotId existed get it from their token. When the same
 * Telegram bot was added twice, the copy that's switched on (else the newest) keeps
 * the id; the other is a duplicate its owner can merge into it from the bot page.
 */
export async function backfillTelegramBotIds(fastify: FastifyInstance): Promise<void> {
  const missing = await fastify.prisma.bot.findMany({
    where: { telegramBotId: null, isDemo: false },
    orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
    select: { id: true, token: true },
  });
  for (const bot of missing) {
    let telegramBotId: string;
    try {
      telegramBotId = telegramIdFromToken(decryptToken(bot.token));
    } catch {
      continue;
    }
    const taken = await fastify.prisma.bot.findUnique({ where: { telegramBotId }, select: { id: true } });
    if (!taken) await fastify.prisma.bot.update({ where: { id: bot.id }, data: { telegramBotId } });
  }
}

/** For a bot that's a second copy of a Telegram bot already in Botsmith: the copy that has the id. */
export async function liveCopyOf(fastify: FastifyInstance, bot: Pick<Bot, 'id' | 'token' | 'telegramBotId' | 'isDemo'>) {
  if (bot.telegramBotId || bot.isDemo) return null;
  let telegramBotId: string;
  try {
    telegramBotId = telegramIdFromToken(decryptToken(bot.token));
  } catch {
    return null;
  }
  return fastify.prisma.bot.findUnique({ where: { telegramBotId } });
}

export const CONNECT_FIRST = 'Connect your Telegram bot first: open the bot page and paste its token from @BotFather.';

/** A practice bot: everything can be built and tested, but nothing reaches Telegram until a token is connected. */
export async function createPracticeBot(fastify: FastifyInstance, userId: string, name = 'My first bot'): Promise<Bot> {
  const owner = await fastify.prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  const plan = planInfo(owner?.plan);
  const existingCount = await fastify.prisma.bot.count({ where: { userId } });
  if (plan.bots !== null && existingCount >= plan.bots) {
    throw new BotError(`Your ${plan.name} plan allows ${plan.bots} bot${plan.bots === 1 ? '' : 's'}. Upgrade on your Account page to add more.`);
  }
  return fastify.prisma.bot.create({
    data: {
      userId,
      // A placeholder that's never a valid token, so nothing can be sent to Telegram with it
      token: encryptToken(`practice:${crypto.randomBytes(12).toString('hex')}`),
      name,
      isDemo: true,
      isActive: false,
    },
  });
}

/** Turns a practice bot into a real one by connecting a Telegram bot token. */
export async function connectToken(fastify: FastifyInstance, bot: Bot, token: string): Promise<Bot> {
  if (!bot.isDemo) throw new BotError('This bot is already connected to Telegram.');
  if (!isBotToken(token)) throw new BotError('That doesn\'t look like a bot token. Copy it again from @BotFather.');
  const telegramBotId = telegramIdFromToken(token);
  const taken = await fastify.prisma.bot.findUnique({ where: { telegramBotId }, select: { name: true, userId: true } });
  if (taken) {
    // One Telegram bot can only be run by one Botsmith bot, so say whose it is and what to do instead
    throw new BotError(
      taken.userId === bot.userId
        ? `That key already belongs to your bot "${taken.name}". Each Telegram bot can only be in one place, so make a new bot in @BotFather (/newbot) and paste its key here.`
        : 'This bot key is already connected to another Botsmith account, and one Telegram bot can only be connected once. To publish this draft, make a new bot in @BotFather (/newbot) and paste its new key. To work on that existing bot together instead, add its key from the New bot screen ("Add it now").',
      409,
    );
  }
  let botInfo;
  try {
    botInfo = await getMe(token);
  } catch {
    throw new BotError('Invalid bot token. Please check and try again.');
  }
  return fastify.prisma.bot.update({
    where: { id: bot.id },
    data: { token: encryptToken(token), telegramBotId, username: botInfo.username, isDemo: false },
  });
}

/** Points Telegram at our webhook with a fresh secret and marks the bot live. */
/**
 * Saves a new key for a bot whose old one was revoked or changed in @BotFather. BotFather gives
 * the same Telegram bot a new key, so it has to belong to the same bot (same number before the colon).
 * A bot that was running gets its webhook set again, so it starts answering at once.
 */
export async function replaceKey(fastify: FastifyInstance, bot: Bot, token: string): Promise<Bot> {
  if (bot.isDemo) throw new BotError(CONNECT_FIRST);
  if (!isBotToken(token)) throw new BotError("That doesn't look like a bot token. Copy it again from @BotFather.");
  if (telegramIdFromToken(token) !== telegramIdFromToken(decryptToken(bot.token))) {
    throw new BotError("That key belongs to a different Telegram bot. Paste the new key of this same bot from @BotFather (Bot Settings, API Token).");
  }
  try {
    await getMe(token);
  } catch {
    throw new BotError('Invalid bot token. Please check and try again.');
  }
  const saved = await fastify.prisma.bot.update({ where: { id: bot.id }, data: { token: encryptToken(token) } });
  await clearNotice(fastify, bot.userId, `key_problem:${bot.id}`);
  return saved.isActive ? activateBot(fastify, saved) : saved;
}

export async function activateBot(fastify: FastifyInstance, bot: Bot): Promise<Bot> {
  if (bot.isDemo) throw new BotError(CONNECT_FIRST);
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new BotError('API_URL is not configured', 500);

  // Fresh secret on every activation; the webhook rejects calls without it
  const webhookSecret = crypto.randomBytes(32).toString('hex');
  try {
    await setWebhook(decryptToken(bot.token), `${apiUrl}/webhook/${bot.id}`, webhookSecret);
  } catch (err) {
    throw new BotError(err instanceof Error ? err.message : 'Failed to set webhook');
  }
  // Turning a bot on starts a fresh idle clock and clears any "paused for being idle" mark
  return fastify.prisma.bot.update({
    where: { id: bot.id },
    data: { isActive: true, webhookSecret, activatedAt: new Date(), idleWarnedAt: null, autoPausedAt: null },
  });
}

export async function pauseBot(fastify: FastifyInstance, bot: Bot): Promise<Bot> {
  if (bot.isDemo) return bot;
  try {
    await deleteWebhook(decryptToken(bot.token));
  } catch (err) {
    fastify.log.warn({ err }, 'deleteWebhook error (non-fatal)');
  }
  return fastify.prisma.bot.update({ where: { id: bot.id }, data: { isActive: false } });
}
