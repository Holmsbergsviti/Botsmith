import type { FastifyInstance } from 'fastify';
import { Prisma, type Broadcast } from '@hob/db';
import { decryptToken } from './crypto.js';
import { sendFlowMessage } from './telegram.js';

// Sending broadcasts in small batches. Serverless functions stop after a few
// seconds, so each call sends one batch; the dashboard (while open) and the
// scheduler (every minute) keep calling until the broadcast is DONE. Each batch
// stays under Telegram's ~30 messages per second limit.

const BATCH = 25;
const PAUSE_MS = 40;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const audience = (botId: string, tag?: string | null): Prisma.BotUserWhereInput => ({
  botId,
  blocked: false,
  ...(tag ? { tags: { has: tag } } : {}),
});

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
  let sent = 0;
  let failed = 0;
  let cursor = broadcast.cursor;
  for (const r of recipients) {
    let result = await sendFlowMessage(token, r.telegramUserId, message);
    if (!result.ok && result.errorCode === 429 && result.retryAfter && result.retryAfter <= 5) {
      // Rate limited: wait as told and retry once
      await sleep(result.retryAfter * 1000);
      result = await sendFlowMessage(token, r.telegramUserId, message);
    }
    if (result.ok) sent++;
    else {
      failed++;
      if (result.errorCode === 403) {
        await fastify.prisma.botUser.update({ where: { id: r.id }, data: { blocked: true } });
      }
    }
    cursor = r.id;
    await sleep(PAUSE_MS);
  }

  const done = recipients.length < BATCH;
  return fastify.prisma.broadcast.update({
    where: { id: broadcast.id },
    data: {
      sent: { increment: sent },
      failed: { increment: failed },
      cursor,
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
