import type { FastifyInstance } from 'fastify';
import { FREE_IDLE_PAUSE_DAYS, FREE_IDLE_WARN_DAYS } from '@hob/flow';
import { decryptToken } from './crypto.js';
import { notifyOwner } from './runtime.js';
import { pauseBot } from './botService.js';
import { addNotice } from './notices.js';

// Free-plan bots that nobody has used or edited for a month are paused (Grow bots never are), so
// abandoned bots don't sit on Telegram forever. The owner is told a week before, a paused bot
// can be restarted with one click, and restarting starts a fresh month.

const DAY = 86_400_000;

export type IdleState = 'active' | 'warn' | 'pause';

/** Where a bot stands, given when it was last used or edited. */
export function idleState(lastActivity: Date, now = new Date()): { state: IdleState; pausesAt: Date } {
  const pausesAt = new Date(lastActivity.getTime() + FREE_IDLE_PAUSE_DAYS * DAY);
  const warnAt = new Date(pausesAt.getTime() - FREE_IDLE_WARN_DAYS * DAY);
  return { state: now >= pausesAt ? 'pause' : now >= warnAt ? 'warn' : 'active', pausesAt };
}

export type IdleAction = { action: 'none' } | { action: 'forget' } | { action: 'warn'; days: number } | { action: 'pause' };

/**
 * What to do about a bot now. Nobody is paused without a warning first: the owner always gets a
 * full week after being told (so bots that were already idle when this began get a week too).
 */
export function idleAction(last: Date, warnedAt: Date | null, now = new Date()): IdleAction {
  const { state, pausesAt } = idleState(last, now);
  const warned = !!warnedAt && warnedAt > last;
  if (state === 'active') return warnedAt ? { action: 'forget' } : { action: 'none' };
  if (!warned) {
    const days = state === 'pause' ? FREE_IDLE_WARN_DAYS : Math.max(1, Math.ceil((pausesAt.getTime() - now.getTime()) / DAY));
    return { action: 'warn', days };
  }
  const graceOver = now.getTime() - warnedAt!.getTime() >= FREE_IDLE_WARN_DAYS * DAY;
  return state === 'pause' && graceOver ? { action: 'pause' } : { action: 'none' };
}

/**
 * The last time anyone used or edited the bot: a person's message or tap, a saved or published
 * chat or Mini App, turning the bot on, or when it was made.
 */
export async function lastActivity(fastify: FastifyInstance, botId: string): Promise<Date> {
  const bot = await fastify.prisma.bot.findUnique({
    where: { id: botId },
    select: {
      createdAt: true,
      activatedAt: true,
      flow: { select: { updatedAt: true } },
      app: { select: { updatedAt: true } },
    },
  });
  const people = await fastify.prisma.botUser.aggregate({ where: { botId }, _max: { lastSeenAt: true } });
  const times = [bot?.createdAt, bot?.activatedAt, bot?.flow?.updatedAt, bot?.app?.updatedAt, people._max.lastSeenAt];
  return new Date(Math.max(...times.flatMap((d) => (d ? [d.getTime()] : [0]))));
}

const dashboardUrl = () => {
  const base = process.env.WEB_URL ?? process.env.API_URL;
  return base ? base.replace(/\/$/, '') : '';
};

/** Warns owners of Free bots that are about to pause, and pauses the ones that ran out. Run hourly. */
export async function pauseIdleBots(fastify: FastifyInstance, now = new Date()): Promise<{ warned: number; paused: number }> {
  let warned = 0;
  let paused = 0;
  const bots = await fastify.prisma.bot.findMany({
    where: {
      isActive: true,
      isDemo: false,
      user: { plan: 'FREE' },
      // Cheap first cut: a bot made or turned on recently can't be near the warning yet
      createdAt: { lt: new Date(now.getTime() - (FREE_IDLE_PAUSE_DAYS - FREE_IDLE_WARN_DAYS) * DAY) },
    },
    include: { user: { select: { telegramId: true } } },
    take: 500,
  });
  for (const bot of bots) {
    const last = await lastActivity(fastify, bot.id);
    const todo = idleAction(last, bot.idleWarnedAt, now);
    if (todo.action === 'none') continue;
    if (todo.action === 'forget') {
      // Used again since the warning: forget it, so the next idle spell warns again
      await fastify.prisma.bot.update({ where: { id: bot.id }, data: { idleWarnedAt: null } });
      continue;
    }
    const owner = { token: decryptToken(bot.token), adminChatId: bot.adminChatId, ownerTelegramId: bot.user.telegramId, botName: bot.name };
    const link = `${dashboardUrl()}/bots/${bot.id}`;
    try {
      if (todo.action === 'warn') {
        await notifyOwner(
          owner,
          `Nobody has used this bot for a while, so it will pause in ${todo.days} ${todo.days === 1 ? 'day' : 'days'} (Free plan). Message it or edit it to keep it running, or switch to Grow so it never pauses.\n${link}`.trim(),
        ).catch((err) => fastify.log.warn({ err, botId: bot.id }, 'Idle warning failed'));
        await fastify.prisma.bot.update({ where: { id: bot.id }, data: { idleWarnedAt: now } });
        const pausesAt = new Date(last.getTime() + FREE_IDLE_PAUSE_DAYS * DAY);
        await addNotice(fastify, bot.userId, {
          kind: 'bot_pausing',
          data: { botId: bot.id, bot: bot.name, pausesAt: pausesAt.toISOString() },
          link: `/bots/${bot.id}`,
          dedupeKey: `bot_pausing:${bot.id}:${pausesAt.toISOString().slice(0, 10)}`,
        });
        warned++;
      } else {
        await pauseBot(fastify, bot);
        await fastify.prisma.bot.update({ where: { id: bot.id }, data: { autoPausedAt: now } });
        await addNotice(fastify, bot.userId, {
          kind: 'bot_paused',
          data: { botId: bot.id, bot: bot.name },
          link: `/bots/${bot.id}`,
          dedupeKey: `bot_paused:${bot.id}:${now.toISOString().slice(0, 10)}`,
        });
        await notifyOwner(
          owner,
          `This bot was paused because nobody used it for ${FREE_IDLE_PAUSE_DAYS} days (Free plan). Open it and press Activate to restart it any time.\n${link}`.trim(),
        ).catch((err) => fastify.log.warn({ err, botId: bot.id }, 'Idle pause notice failed'));
        paused++;
      }
    } catch (err) {
      fastify.log.error({ err, botId: bot.id }, 'Idle check failed');
    }
  }
  return { warned, paused };
}
