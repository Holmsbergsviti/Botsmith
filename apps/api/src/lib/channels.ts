import type { FastifyInstance } from 'fastify';
import { Prisma, type ChannelPost } from '@hob/db';
import { decryptToken } from './crypto.js';
import { botApi } from './telegram.js';

// Posting to Telegram channels (and groups) the bot is an admin of, with emoji
// vote buttons and link buttons whose clicks we count through a redirect.

const CAPTION_LIMIT = 1024;
const DAY = 86_400_000;

type LinkButton = { label: string; url: string };

export const clickUrl = (postId: string, index: number) =>
  `${(process.env.API_URL ?? '').replace(/\/$/, '')}/r/${postId}/${index}`;

/** Inline keyboard: one row of vote buttons with live counts, then one link button per row. */
export function postMarkup(post: ChannelPost): Record<string, unknown> | undefined {
  const rows: Record<string, unknown>[][] = [];
  if (post.reactions.length) {
    rows.push(
      post.reactions.map((emoji, i) => ({
        text: post.votes[i] ? `${emoji} ${post.votes[i]}` : emoji,
        callback_data: `v:${post.id}:${i}`,
      })),
    );
  }
  const links = (post.buttons as LinkButton[] | null) ?? [];
  links.forEach((b, i) => rows.push([{ text: b.label, url: clickUrl(post.id, i) }]));
  return rows.length ? { inline_keyboard: rows } : undefined;
}

/** Sends a post to its channel now and records the result. */
export async function publishPost(fastify: FastifyInstance, post: ChannelPost): Promise<ChannelPost> {
  const [bot, chat] = await Promise.all([
    fastify.prisma.bot.findUnique({ where: { id: post.botId } }),
    fastify.prisma.telegramChat.findUnique({ where: { id: post.chatId } }),
  ]);
  if (!bot || !chat) return post;
  const token = decryptToken(bot.token);
  const markup = postMarkup(post);
  try {
    let message: { message_id: number };
    if (post.imageUrl && post.text.length <= CAPTION_LIMIT) {
      message = await botApi(token, 'sendPhoto', { chat_id: chat.chatId, photo: post.imageUrl, caption: post.text, reply_markup: markup });
    } else {
      if (post.imageUrl) await botApi(token, 'sendPhoto', { chat_id: chat.chatId, photo: post.imageUrl });
      message = await botApi(token, 'sendMessage', { chat_id: chat.chatId, text: post.text, reply_markup: markup });
    }
    return fastify.prisma.channelPost.update({
      where: { id: post.id },
      data: { status: 'SENT', messageId: message.message_id, sentAt: new Date(), error: null },
    });
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Telegram refused the post';
    fastify.log.warn({ err, postId: post.id }, 'Channel post failed');
    return fastify.prisma.channelPost.update({ where: { id: post.id }, data: { status: 'FAILED', error } });
  }
}

/** Publishes scheduled posts whose time has come; repeating ones post a copy and move to the next date. */
export async function publishDuePosts(fastify: FastifyInstance, now = new Date(), deadline = Date.now() + 10_000): Promise<number> {
  const due = await fastify.prisma.channelPost.findMany({
    where: { status: 'SCHEDULED', sendAt: { lte: now } },
    orderBy: { sendAt: 'asc' },
    take: 30,
  });
  let published = 0;
  for (const post of due) {
    if (Date.now() > deadline) break;
    if (post.repeat) {
      let next = post.sendAt!.getTime();
      const step = post.repeat === 'DAILY' ? DAY : 7 * DAY;
      while (next <= now.getTime()) next += step;
      // Claim it by moving the date first, so two runs can't both post it
      const claimed = await fastify.prisma.channelPost.updateMany({
        where: { id: post.id, status: 'SCHEDULED', sendAt: post.sendAt },
        data: { sendAt: new Date(next) },
      });
      if (!claimed.count) continue;
      const copy = await fastify.prisma.channelPost.create({
        data: {
          botId: post.botId,
          chatId: post.chatId,
          text: post.text,
          imageUrl: post.imageUrl,
          buttons: post.buttons ?? Prisma.JsonNull,
          reactions: post.reactions,
          votes: post.reactions.map(() => 0),
          clicks: ((post.buttons as LinkButton[] | null) ?? []).map(() => 0),
          repeatOfId: post.id,
          sendAt: now,
        },
      });
      await publishPost(fastify, copy);
    } else {
      // Claim by clearing sendAt so a parallel run skips it
      const claimed = await fastify.prisma.channelPost.updateMany({
        where: { id: post.id, status: 'SCHEDULED', sendAt: post.sendAt },
        data: { sendAt: null },
      });
      if (!claimed.count) continue;
      await publishPost(fastify, { ...post, sendAt: null });
    }
    published++;
  }
  return published;
}

/** A vote button was pressed: record one vote per person and refresh the counts on the post. */
export async function recordVote(
  fastify: FastifyInstance,
  token: string,
  data: string,
  telegramUserId: string,
): Promise<string | null> {
  const [, postId, raw] = data.split(':');
  const option = Number(raw);
  const post = postId ? await fastify.prisma.channelPost.findUnique({ where: { id: postId }, include: { chat: true } }) : null;
  if (!post || !Number.isInteger(option) || option < 0 || option >= post.reactions.length) return null;

  const previous = await fastify.prisma.postVote.findUnique({ where: { postId_telegramUserId: { postId: post.id, telegramUserId } } });
  if (previous?.option === option) {
    // Pressing the same button again takes the vote back
    await fastify.prisma.postVote.delete({ where: { id: previous.id } });
  } else {
    await fastify.prisma.postVote.upsert({
      where: { postId_telegramUserId: { postId: post.id, telegramUserId } },
      update: { option },
      create: { postId: post.id, telegramUserId, option },
    });
  }
  const counts = await fastify.prisma.postVote.groupBy({ by: ['option'], where: { postId: post.id }, _count: true });
  const votes = post.reactions.map((_, i) => counts.find((c) => c.option === i)?._count ?? 0);
  const updated = await fastify.prisma.channelPost.update({ where: { id: post.id }, data: { votes } });
  if (post.messageId) {
    await botApi(token, 'editMessageReplyMarkup', {
      chat_id: post.chat.chatId,
      message_id: post.messageId,
      reply_markup: postMarkup(updated),
    }).catch(() => undefined);
  }
  return previous?.option === option ? 'Vote removed' : `You voted ${post.reactions[option]}`;
}
