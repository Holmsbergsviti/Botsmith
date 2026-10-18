import type { FastifyInstance } from 'fastify';
import type { TelegramChat } from '@hob/db';
import { filterViolation, interpolate, readGroupSettings, type GroupSettings } from '@hob/flow';
import { botApi } from './telegram.js';

// Moderation for groups the bot is an admin of: welcome messages, a join captcha,
// link/forward/word filters, warnings with mute or ban, /rules and admin commands.

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  is_bot?: boolean;
}

export interface GroupMessage {
  message_id: number;
  from?: TgUser;
  chat: { id: number; type?: string; title?: string; username?: string };
  text?: string;
  caption?: string;
  new_chat_members?: TgUser[];
  forward_origin?: unknown;
  forward_from?: unknown;
  forward_from_chat?: unknown;
  entities?: { type: string }[];
  caption_entities?: { type: string }[];
  reply_to_message?: { message_id: number; from?: TgUser };
}

const MUTE_HOURS = 24;
const NO_RIGHTS = {
  can_send_messages: false,
  can_send_audios: false,
  can_send_documents: false,
  can_send_photos: false,
  can_send_videos: false,
  can_send_video_notes: false,
  can_send_voice_notes: false,
  can_send_polls: false,
  can_send_other_messages: false,
  can_add_web_page_previews: false,
};
const ALL_RIGHTS = Object.fromEntries(Object.keys(NO_RIGHTS).map((k) => [k, true]));

const nameOf = (u: TgUser) => [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.username ? `@${u.username}` : 'Someone');

/** Finds (or records) the group this message came from. */
async function groupFor(fastify: FastifyInstance, botId: string, msg: GroupMessage): Promise<TelegramChat> {
  return fastify.prisma.telegramChat.upsert({
    where: { botId_chatId: { botId, chatId: String(msg.chat.id) } },
    update: {},
    create: {
      botId,
      chatId: String(msg.chat.id),
      title: msg.chat.title ?? String(msg.chat.id),
      username: msg.chat.username,
      type: msg.chat.type ?? 'group',
    },
  });
}

export async function handleGroupMessage(fastify: FastifyInstance, botId: string, token: string, msg: GroupMessage) {
  const chat = await groupFor(fastify, botId, msg);
  const settings = readGroupSettings(chat.settings);
  const chatId = msg.chat.id;
  const send = (text: string, extra: Record<string, unknown> = {}) =>
    botApi<{ message_id: number }>(token, 'sendMessage', { chat_id: chatId, text, ...extra });

  // People joining
  if (msg.new_chat_members?.length) {
    for (const member of msg.new_chat_members.filter((m) => !m.is_bot)) {
      if (settings.captcha.enabled) await startCaptcha(fastify, token, chat, member, settings);
      else if (settings.welcome.enabled) await send(welcomeText(settings, member, chat));
    }
    return;
  }

  const from = msg.from;
  if (!from || from.is_bot) return;
  const text = msg.text?.trim() ?? '';

  // Commands
  const command = text.startsWith('/') ? text.split(/\s+/)[0]!.replace(/@\w+$/, '').toLowerCase() : '';
  if (command === '/rules') {
    if (settings.rules.trim()) await send(`📜 Rules of ${chat.title}\n\n${settings.rules}`);
    return;
  }
  if (['/warn', '/unwarn', '/mute', '/unmute', '/ban'].includes(command)) {
    if (!(await isAdmin(token, chatId, from.id))) return;
    const target = msg.reply_to_message?.from;
    if (!target || target.is_bot) {
      await send('Reply to a message from the person, then send the command.');
      return;
    }
    if (await isAdmin(token, chatId, target.id)) {
      await send("Admins can't be warned, muted or banned.");
      return;
    }
    if (command === '/warn') await warn(fastify, token, chat, target, settings, 'an admin warned you');
    if (command === '/unwarn') {
      await fastify.prisma.groupWarning.updateMany({ where: { chatId: chat.id, telegramUserId: String(target.id) }, data: { count: 0 } });
      await send(`✅ ${nameOf(target)}'s warnings were cleared.`);
    }
    if (command === '/mute') await mute(token, chatId, target, send);
    if (command === '/unmute') {
      await botApi(token, 'restrictChatMember', { chat_id: chatId, user_id: target.id, permissions: ALL_RIGHTS });
      await send(`🔊 ${nameOf(target)} can write again.`);
    }
    if (command === '/ban') await ban(token, chatId, target, send);
    return;
  }

  // Filters (admins are exempt)
  const entities = [...(msg.entities ?? []), ...(msg.caption_entities ?? [])];
  const violation = filterViolation(settings, {
    text: msg.text,
    caption: msg.caption,
    forwarded: !!(msg.forward_origin || msg.forward_from || msg.forward_from_chat),
    hasLinkEntity: entities.some((e) => e.type === 'url' || e.type === 'text_link'),
  });
  if (!violation || (await isAdmin(token, chatId, from.id))) return;
  await botApi(token, 'deleteMessage', { chat_id: chatId, message_id: msg.message_id }).catch(() => undefined);
  const reason = violation === 'link' ? 'links are not allowed' : violation === 'forward' ? 'forwarded messages are not allowed' : 'that word is not allowed';
  if (settings.warnings.warnOnFilter) await warn(fastify, token, chat, from, settings, reason);
}

function welcomeText(settings: GroupSettings, member: TgUser, chat: TelegramChat) {
  return interpolate(settings.welcome.text, { first_name: member.first_name ?? nameOf(member), group: chat.title });
}

async function isAdmin(token: string, chatId: number, userId: number): Promise<boolean> {
  const member = await botApi<{ status: string }>(token, 'getChatMember', { chat_id: chatId, user_id: userId }).catch(() => null);
  return member?.status === 'administrator' || member?.status === 'creator';
}

async function warn(fastify: FastifyInstance, token: string, chat: TelegramChat, user: TgUser, settings: GroupSettings, reason: string) {
  const chatId = Number(chat.chatId);
  const send = (text: string) => botApi(token, 'sendMessage', { chat_id: chatId, text });
  const record = await fastify.prisma.groupWarning.upsert({
    where: { chatId_telegramUserId: { chatId: chat.id, telegramUserId: String(user.id) } },
    update: { count: { increment: 1 }, name: nameOf(user) },
    create: { chatId: chat.id, telegramUserId: String(user.id), name: nameOf(user), count: 1 },
  });
  const { limit, action } = settings.warnings;
  if (record.count < limit) {
    await send(`⚠️ ${nameOf(user)}: ${reason}. Warning ${record.count} of ${limit}.`);
    return;
  }
  await fastify.prisma.groupWarning.update({ where: { id: record.id }, data: { count: 0 } });
  if (action === 'ban') await ban(token, chatId, user, send);
  else await mute(token, chatId, user, send);
}

async function mute(token: string, chatId: number, user: TgUser, send: (t: string) => Promise<unknown>) {
  await botApi(token, 'restrictChatMember', {
    chat_id: chatId,
    user_id: user.id,
    permissions: NO_RIGHTS,
    until_date: Math.floor(Date.now() / 1000) + MUTE_HOURS * 3600,
  });
  await send(`🔇 ${nameOf(user)} is muted for ${MUTE_HOURS} hours.`);
}

async function ban(token: string, chatId: number, user: TgUser, send: (t: string) => Promise<unknown>) {
  await botApi(token, 'banChatMember', { chat_id: chatId, user_id: user.id });
  await send(`⛔ ${nameOf(user)} was removed from the group.`);
}

/** Mutes a newcomer until they press the button; the scheduler removes them if they don't. */
async function startCaptcha(fastify: FastifyInstance, token: string, chat: TelegramChat, member: TgUser, settings: GroupSettings) {
  const chatId = Number(chat.chatId);
  await botApi(token, 'restrictChatMember', { chat_id: chatId, user_id: member.id, permissions: NO_RIGHTS }).catch(() => undefined);
  const prompt = await botApi<{ message_id: number }>(token, 'sendMessage', {
    chat_id: chatId,
    text: `👋 ${nameOf(member)}, press the button within ${settings.captcha.timeoutMinutes} minute${settings.captcha.timeoutMinutes === 1 ? '' : 's'} to show you're a person and start chatting.`,
    reply_markup: { inline_keyboard: [[{ text: "✅ I'm a person", callback_data: `cap:${member.id}` }]] },
  });
  await fastify.prisma.scheduledJob.create({
    data: {
      botId: chat.botId,
      kind: 'CAPTCHA_TIMEOUT',
      runAt: new Date(Date.now() + settings.captcha.timeoutMinutes * 60_000),
      payload: { chatId: chat.chatId, userId: member.id, messageId: prompt.message_id },
    },
  });
}

/** The captcha button was pressed. Only the newcomer it was meant for can pass it. */
export async function passCaptcha(
  fastify: FastifyInstance,
  botId: string,
  token: string,
  data: string,
  from: TgUser,
  message: { chat: { id: number }; message_id: number },
): Promise<string> {
  const userId = Number(data.slice(4));
  if (userId !== from.id) return 'This button is for the new member';
  const chatId = message.chat.id;
  await botApi(token, 'restrictChatMember', { chat_id: chatId, user_id: userId, permissions: ALL_RIGHTS }).catch(() => undefined);
  await botApi(token, 'deleteMessage', { chat_id: chatId, message_id: message.message_id }).catch(() => undefined);
  await fastify.prisma.scheduledJob.updateMany({
    where: {
      botId,
      kind: 'CAPTCHA_TIMEOUT',
      status: 'PENDING',
      AND: [{ payload: { path: ['userId'], equals: userId } }, { payload: { path: ['chatId'], equals: String(chatId) } }],
    },
    data: { status: 'CANCELED' },
  });
  const chat = await fastify.prisma.telegramChat.findUnique({ where: { botId_chatId: { botId, chatId: String(chatId) } } });
  const settings = readGroupSettings(chat?.settings);
  if (chat && settings.welcome.enabled) {
    await botApi(token, 'sendMessage', { chat_id: chatId, text: welcomeText(settings, from, chat) });
  }
  return 'Welcome! You can write now.';
}

/** Scheduler: the newcomer didn't press the captcha button in time. */
export async function captchaTimeout(fastify: FastifyInstance, botId: string, token: string, payload: { chatId: string; userId: number; messageId: number }) {
  await botApi(token, 'banChatMember', {
    chat_id: payload.chatId,
    user_id: payload.userId,
    // A short ban removes them but lets them try joining again later
    until_date: Math.floor(Date.now() / 1000) + 60,
  }).catch((err) => fastify.log.warn({ err, botId }, 'Captcha removal failed'));
  await botApi(token, 'deleteMessage', { chat_id: payload.chatId, message_id: payload.messageId }).catch(() => undefined);
}

/** Someone asked to join through an approval link: approve them and/or message them, per the chat's settings. */
export async function handleJoinRequest(
  fastify: FastifyInstance,
  botId: string,
  token: string,
  request: { chat: { id: number; title?: string }; from: TgUser; user_chat_id: number },
) {
  const chat = await fastify.prisma.telegramChat.findUnique({ where: { botId_chatId: { botId, chatId: String(request.chat.id) } } });
  if (!chat) return;
  const { autoApprove, message } = readGroupSettings(chat.settings).joinRequests;
  if (autoApprove) {
    await botApi(token, 'approveChatJoinRequest', { chat_id: request.chat.id, user_id: request.from.id }).catch((err) =>
      fastify.log.warn({ err, botId }, 'Join request approval failed'),
    );
  }
  if (message.trim()) {
    const text = interpolate(message, { first_name: request.from.first_name ?? nameOf(request.from), group: chat.title });
    await botApi(token, 'sendMessage', { chat_id: request.user_chat_id, text }).catch(() => undefined);
  }
}
