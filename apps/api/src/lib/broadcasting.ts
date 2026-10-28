import type { FastifyInstance } from 'fastify';
import { Prisma, type Broadcast } from '@hob/db';
import { decryptToken } from './crypto.js';
import { sendFlowMessage } from './telegram.js';

// Sending broadcasts in batches. Serverless functions stop after a few seconds, so each call sends
// one batch; the dashboard (while open) and the scheduler (every minute) keep calling until the
// broadcast is DONE. Within a batch, messages go out in waves of WAVE at once, one wave a second,
// under Telegram's limit of about 30 messages a second per bot.

const BATCH = 100;
const WAVE = 20;
const WAVE_MS = 1_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const audience = (botId: string, tag?: string | null): Prisma.BotUserWhereInput => ({
  botId,
  blocked: false,
  ...(tag ? { tags: { has: tag } } : {}),
});

type SendResult = Awaited<ReturnType<typeof sendFlowMessage>>;

/**
 * Sends to every item, `wave` at a time and at most one wave per `waveMs`. A message Telegram rate-limits
 * (429 with a short retry_after) is retried once after waiting as told. Results come back in item order.
 */
export async function sendInWaves<T>(
  items: T[],
  send: (item: T) => Promise<SendResult>,
  { wave = WAVE, waveMs = WAVE_MS, wait = sleep }: { wave?: number; waveMs?: number; wait?: (ms: number) => Promise<unknown> } = {},
): Promise<SendResult[]> {
  const results: SendResult[] = [];
  // A network error counts as a failed send for that person, not for the whole batch
  const safeSend = (item: T) => send(item).catch((): SendResult => ({ ok: false }));
  for (let i = 0; i < items.length; i += wave) {
    const started = Date.now();
    const chunk = items.slice(i, i + wave);
    const first = await Promise.all(chunk.map(safeSend));
    const retryAfter = Math.max(0, ...first.map((r) => (!r.ok && r.errorCode === 429 && r.retryAfter && r.retryAfter <= 5 ? r.retryAfter : 0)));
    if (retryAfter) {
      await wait(retryAfter * 1000);
      for (const [j, r] of first.entries()) if (!r.ok && r.errorCode === 429) first[j] = await safeSend(chunk[j]!);
    }
    results.push(...first);
    const left = waveMs - (Date.now() - started);
    if (i + wave < items.length && left > 0) await wait(left);
  }
  return results;
}

export async function sendBroadcastBatch(fastify: FastifyInstance, broadcast: Broadcast): Promise<Broadcast> {
  if (broadcast.status !== 'SENDING') return broadcast;
  const bot = await fastify.prisma.bot.findUnique({ where: { id: broadcast.botId } });
  if (!bot) return broadcast;

  const recipients = await fastify.prisma.botUser.findMany({
    where: { ...audience(bot.id, broadcast.tag), ...(broadcast.cursor ? { id: { gt: broadcast.cursor } } : {}) },
    orderBy: { id: 'asc' },
    take: BATCH,
    select: { id: true, telegramUserId: true },
  });

  const token = decryptToken(bot.token);
  const buttons = (broadcast.buttons as { label: string; url: string }[] | null) ?? [];
  const message = {
    text: broadcast.text,
    imageUrl: broadcast.imageUrl ?? undefined,
    buttons: buttons.map((b) => ({ label: b.label, url: b.url })),
    keyboard: buttons.length ? ('inline' as const) : undefined,
  };
  const results = await sendInWaves(recipients, (r) => sendFlowMessage(token, r.telegramUserId, message));
  const sent = results.filter((r) => r.ok).length;
  const failed = results.length - sent;
  // People who blocked the bot aren't sent to again
  const blocked = recipients.filter((_, i) => results[i]!.errorCode === 403).map((r) => r.id);
  if (blocked.length) await fastify.prisma.botUser.updateMany({ where: { id: { in: blocked } }, data: { blocked: true } });

  const done = recipients.length < BATCH;
  return fastify.prisma.broadcast.update({
    where: { id: broadcast.id },
    data: {
      sent: { increment: sent },
      failed: { increment: failed },
      cursor: recipients.at(-1)?.id ?? broadcast.cursor,
      ...(done ? { status: 'DONE' } : {}),
    },
  });
}

const DAY = 86_400_000;

/**
 * Starts broadcasts whose time has come. A repeating broadcast stays SCHEDULED
 * for its next date and sends a copy each time.
 */
export async function startDueBroadcasts(fastify: FastifyInstance, now = new Date()): Promise<number> {
  const due = await fastify.prisma.broadcast.findMany({
    where: { status: 'SCHEDULED', sendAt: { lte: now } },
    take: 50,
  });
  for (const b of due) {
    const total = await fastify.prisma.botUser.count({ where: audience(b.botId, b.tag) });
    if (b.repeat) {
      let next = b.sendAt!.getTime();
      const step = b.repeat === 'DAILY' ? DAY : 7 * DAY;
      while (next <= now.getTime()) next += step;
      // Claim it by moving the date first, so two scheduler runs can't both send it
      const claimed = await fastify.prisma.broadcast.updateMany({
        where: { id: b.id, status: 'SCHEDULED', sendAt: b.sendAt },
        data: { sendAt: new Date(next) },
      });
      if (!claimed.count) continue;
      await fastify.prisma.broadcast.create({
        data: {
          botId: b.botId,
          text: b.text,
          imageUrl: b.imageUrl,
          buttons: b.buttons ?? Prisma.JsonNull,
          tag: b.tag,
          total,
          status: 'SENDING',
          repeatOfId: b.id,
        },
      });
    } else {
      await fastify.prisma.broadcast.updateMany({
        where: { id: b.id, status: 'SCHEDULED' },
        data: { status: 'SENDING', total },
      });
    }
  }
  return due.length;
}
