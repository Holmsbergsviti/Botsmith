import type { FastifyInstance } from 'fastify';
import { Prisma } from '@hob/db';
import { botsWithBadKey } from './tokenHealth.js';

// The account inbox. Notices only tell the owner something; nothing here changes a plan, a bot or
// a setting. Each event has a key, so the same thing is added once however often it is noticed.

export type NoticeKind =
  | 'bot_pausing'
  | 'bot_paused'
  | 'key_problem'
  | 'usage_warning'
  | 'usage_limit'
  | 'payment_failed'
  | 'subscription_ending'
  | 'plan_ended'
  | 'card_missing';

export interface Notice {
  kind: NoticeKind;
  /** Values the website puts in the wording (bot name, date, numbers) */
  data: Record<string, string | number>;
  link?: string;
  dedupeKey: string;
}

/** Adds a notice unless the same one is already there. Never throws, so a failure can't break what triggered it. */
export async function addNotice(fastify: FastifyInstance, userId: string, notice: Notice): Promise<boolean> {
  try {
    await fastify.prisma.notification.create({
      data: { userId, kind: notice.kind, data: notice.data as Prisma.InputJsonObject, link: notice.link, dedupeKey: notice.dedupeKey },
    });
    return true;
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) fastify.log.warn({ err, kind: notice.kind }, 'Could not add a notice');
    return false;
  }
}

/** Removes a notice that no longer applies (e.g. the bot's key was fixed). */
export async function clearNotice(fastify: FastifyInstance, userId: string, dedupeKey: string): Promise<void> {
  await fastify.prisma.notification.deleteMany({ where: { userId, dedupeKey } }).catch(() => undefined);
}

/**
 * Asks Telegram whether running bots' keys still work, and adds or removes the "key problem" notice.
 * Run hourly; the answers are remembered for a few minutes, so this stays cheap.
 */
export async function checkBotKeys(fastify: FastifyInstance): Promise<number> {
  const bots = await fastify.prisma.bot.findMany({
    where: { isActive: true, isDemo: false },
    select: { id: true, name: true, token: true, isDemo: true, userId: true },
    take: 300,
  });
  const bad = await botsWithBadKey(bots);
  let added = 0;
  for (const bot of bots) {
    const key = `key_problem:${bot.id}`;
    if (bad.has(bot.id)) {
      if (await addNotice(fastify, bot.userId, { kind: 'key_problem', data: { botId: bot.id, bot: bot.name }, link: `/bots/${bot.id}`, dedupeKey: key })) added++;
    } else {
      await clearNotice(fastify, bot.userId, key);
    }
  }
  return added;
}
