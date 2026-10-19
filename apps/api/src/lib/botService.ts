import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import type { Bot } from '@hob/db';
import { planInfo } from './plans.js';
import { decryptToken, encryptToken } from './crypto.js';
import { deleteWebhook, getMe, isBotToken, setWebhook } from './telegram.js';

// Bot lifecycle shared by the dashboard API and the Botsmith builder bot in Telegram.

/** An error whose message is safe to show the user, with the HTTP status to use. */
export class BotError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export async function createBotForUser(
  fastify: FastifyInstance,
  userId: string,
  token: string,
  options: { name?: string; adminChatId?: string } = {},
): Promise<Bot> {
  const owner = await fastify.prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  const plan = planInfo(owner?.plan);
  const existingCount = await fastify.prisma.bot.count({ where: { userId } });
  if (plan.bots !== null && existingCount >= plan.bots) {
    throw new BotError(
      `Your ${plan.name} plan allows ${plan.bots} bot${plan.bots === 1 ? '' : 's'}. Upgrade on your Account page to add more.`,
    );
  }

  if (!isBotToken(token)) throw new BotError('That doesn\'t look like a bot token. Copy it again from @BotFather.');
  let botInfo;
  try {
    botInfo = await getMe(token);
  } catch {
    throw new BotError('Invalid bot token. Please check and try again.');
  }
  if (!botInfo.is_bot) throw new BotError('Provided token does not belong to a bot.');

  return fastify.prisma.bot.create({
    data: {
      userId,
      token: encryptToken(token),
      name: options.name ?? botInfo.first_name,
      username: botInfo.username,
      isActive: false,
      adminChatId: options.adminChatId,
    },
  });
}

/** Points Telegram at our webhook with a fresh secret and marks the bot live. */
export async function activateBot(fastify: FastifyInstance, bot: Bot): Promise<Bot> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new BotError('API_URL is not configured', 500);

  // Fresh secret on every activation; the webhook rejects calls without it
  const webhookSecret = crypto.randomBytes(32).toString('hex');
  try {
    await setWebhook(decryptToken(bot.token), `${apiUrl}/webhook/${bot.id}`, webhookSecret);
  } catch (err) {
    throw new BotError(err instanceof Error ? err.message : 'Failed to set webhook');
  }
  return fastify.prisma.bot.update({ where: { id: bot.id }, data: { isActive: true, webhookSecret } });
}

export async function pauseBot(fastify: FastifyInstance, bot: Bot): Promise<Bot> {
  try {
    await deleteWebhook(decryptToken(bot.token));
  } catch (err) {
    fastify.log.warn({ err }, 'deleteWebhook error (non-fatal)');
  }
  return fastify.prisma.bot.update({ where: { id: bot.id }, data: { isActive: false } });
}
