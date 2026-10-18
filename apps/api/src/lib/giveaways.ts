import { randomInt } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { Giveaway, TelegramChat } from '@hob/db';
import { decryptToken } from './crypto.js';
import { botApi } from './telegram.js';
import { isChatMember, notifyOwner } from './runtime.js';

// Giveaways posted to a channel or group. Only members can join, and winners are
// checked again when drawn, so people who join and leave right away don't win.

type Winner = { telegramUserId: string; name: string };

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const giveawayText = (g: Pick<Giveaway, 'prize' | 'description' | 'winnersCount' | 'endsAt'>) =>
  [
    `🎁 Giveaway: ${g.prize}`,
    g.description ?? '',
    `${g.winnersCount === 1 ? 'One winner' : `${g.winnersCount} winners`}, drawn ${g.endsAt.toUTCString().replace(/:\d\d GMT$/, ' UTC')}.`,
    'Press the button to take part.',
  ]
    .filter(Boolean)
    .join('\n\n');

const joinMarkup = (id: string, count: number) => ({
  inline_keyboard: [[{ text: count ? `🎉 Join (${count})` : '🎉 Join', callback_data: `g:${id}` }]],
});

/** Posts a new giveaway to its chat. */
export async function postGiveaway(fastify: FastifyInstance, token: string, giveaway: Giveaway, chat: TelegramChat): Promise<Giveaway> {
  const message = await botApi<{ message_id: number }>(token, 'sendMessage', {
    chat_id: chat.chatId,
    text: giveawayText(giveaway),
    reply_markup: joinMarkup(giveaway.id, 0),
  });
  return fastify.prisma.giveaway.update({ where: { id: giveaway.id }, data: { messageId: message.message_id } });
}

/** The Join button was pressed. Returns the notice shown to the person. */
export async function joinGiveaway(
  fastify: FastifyInstance,
  token: string,
  data: string,
  from: { id: number; first_name?: string; last_name?: string; username?: string },
): Promise<string> {
  const giveaway = await fastify.prisma.giveaway.findUnique({ where: { id: data.slice(2) }, include: { chat: true } });
  if (!giveaway) return 'This giveaway no longer exists';
  if (giveaway.status !== 'RUNNING' || giveaway.endsAt <= new Date()) return 'This giveaway has ended';
  if (!(await isChatMember(token, giveaway.chat.chatId, from.id))) {
    return `Join ${giveaway.chat.title} first, then press again`;
  }
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || (from.username ? `@${from.username}` : 'Someone');
  const existing = await fastify.prisma.giveawayEntry.findUnique({
    where: { giveawayId_telegramUserId: { giveawayId: giveaway.id, telegramUserId: String(from.id) } },
  });
  if (existing) return "You're already taking part. Good luck!";
  await fastify.prisma.giveawayEntry.create({ data: { giveawayId: giveaway.id, telegramUserId: String(from.id), name } });
  const count = await fastify.prisma.giveawayEntry.count({ where: { giveawayId: giveaway.id } });
  if (giveaway.messageId) {
    await botApi(token, 'editMessageReplyMarkup', {
      chat_id: giveaway.chat.chatId,
      message_id: giveaway.messageId,
      reply_markup: joinMarkup(giveaway.id, count),
    }).catch(() => undefined);
  }
  return "You're in! Good luck 🍀";
}

/** Draws winners, announces them in the chat, messages them and tells the owner. */
export async function drawGiveaway(fastify: FastifyInstance, giveawayId: string): Promise<Winner[] | null> {
  // Claim it so two runs can't draw twice
  const claimed = await fastify.prisma.giveaway.updateMany({ where: { id: giveawayId, status: 'RUNNING' }, data: { status: 'ENDED' } });
  if (!claimed.count) return null;
  const giveaway = await fastify.prisma.giveaway.findUnique({
    where: { id: giveawayId },
    include: { chat: true, entries: true, bot: { include: { user: { select: { telegramId: true } } } } },
  });
  if (!giveaway) return null;
  const token = decryptToken(giveaway.bot.token);

  // Shuffle, then keep people who are still members until we have enough winners
  const pool = [...giveaway.entries];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const winners: Winner[] = [];
  for (const entry of pool.slice(0, giveaway.winnersCount * 5)) {
    if (winners.length >= giveaway.winnersCount) break;
    if (await isChatMember(token, giveaway.chat.chatId, entry.telegramUserId)) {
      winners.push({ telegramUserId: entry.telegramUserId, name: entry.name });
    }
  }
  await fastify.prisma.giveaway.update({ where: { id: giveaway.id }, data: { winners } });

  const chatId = giveaway.chat.chatId;
  if (giveaway.messageId) {
    await botApi(token, 'editMessageReplyMarkup', { chat_id: chatId, message_id: giveaway.messageId, reply_markup: { inline_keyboard: [] } }).catch(
      () => undefined,
    );
  }
  const list = winners.map((w, i) => `${i + 1}. <a href="tg://user?id=${w.telegramUserId}">${escapeHtml(w.name)}</a>`).join('\n');
  await botApi(token, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: winners.length
      ? `🏆 Giveaway results: ${escapeHtml(giveaway.prize)}\n\n${list}\n\nCongratulations! ${giveaway.entries.length} ${giveaway.entries.length === 1 ? 'person' : 'people'} took part.`
      : `The giveaway for ${escapeHtml(giveaway.prize)} has ended, but nobody could be drawn.`,
    ...(giveaway.messageId ? { reply_parameters: { message_id: giveaway.messageId, allow_sending_without_reply: true } } : {}),
  }).catch((err) => fastify.log.warn({ err, giveawayId }, 'Giveaway results post failed'));

  // Winners only get a private message if they've started the bot before
  for (const w of winners) {
    await botApi(token, 'sendMessage', { chat_id: w.telegramUserId, text: `🎉 You won "${giveaway.prize}" in ${giveaway.chat.title}!` }).catch(() => undefined);
  }
  await notifyOwner(
    { token, adminChatId: giveaway.bot.adminChatId, ownerTelegramId: giveaway.bot.user.telegramId, botName: giveaway.bot.name },
    `Giveaway "${giveaway.prize}" ended with ${giveaway.entries.length} people. Winners: ${winners.map((w) => w.name).join(', ') || 'none'}`,
  ).catch(() => undefined);
  return winners;
}

/** Stops a running giveaway without drawing, and takes the Join button off its post. */
export async function cancelGiveaway(fastify: FastifyInstance, botId: string, giveawayId: string): Promise<boolean> {
  const result = await fastify.prisma.giveaway.updateMany({ where: { id: giveawayId, botId, status: 'RUNNING' }, data: { status: 'CANCELED' } });
  if (!result.count) return false;
  const giveaway = await fastify.prisma.giveaway.findUnique({ where: { id: giveawayId }, include: { chat: true, bot: true } });
  if (giveaway?.messageId) {
    await botApi(decryptToken(giveaway.bot.token), 'editMessageReplyMarkup', {
      chat_id: giveaway.chat.chatId,
      message_id: giveaway.messageId,
      reply_markup: { inline_keyboard: [] },
    }).catch(() => undefined);
  }
  return true;
}

/** Scheduler: draws giveaways whose time is up. */
export async function endDueGiveaways(fastify: FastifyInstance, now = new Date(), deadline = Date.now() + 10_000): Promise<number> {
  const due = await fastify.prisma.giveaway.findMany({ where: { status: 'RUNNING', endsAt: { lte: now } }, select: { id: true }, take: 10 });
  let ended = 0;
  for (const g of due) {
    if (Date.now() > deadline) break;
    if (await drawGiveaway(fastify, g.id)) ended++;
  }
  return ended;
}
