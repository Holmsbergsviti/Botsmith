import crypto from 'crypto';
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Bot } from '@hob/db';
import { BotError, activateBot, createBotForUser, pauseBot } from '../lib/botService.js';
import { goLive } from '../lib/goLive.js';
import { claimManagedBot, noteManagedEvent } from '../lib/managedBots.js';
import { upsertTelegramUser, type TelegramIdentity } from '../lib/telegramAccounts.js';
import { botApi } from '../lib/telegram.js';
import { makeLoginCode, readLinkCode } from '../lib/loginCode.js';
import { linkTelegramToAccount, maskEmail, type LinkResult } from '../lib/accountLink.js';
import { accessibleBot, accessibleBots } from '../lib/access.js';
import { claimUpdate } from '../lib/updates.js';

// The Botsmith bot itself: people create and manage their bots by chatting with it,
// and open the builders as a Mini App. Enabled when BUILDER_BOT_TOKEN is set.

interface Message {
  message_id: number;
  from?: TelegramIdentity;
  chat: { id: number; type: string };
  text?: string;
  /** Service message: the person created a bot that this bot manages */
  managed_bot_created?: { bot?: TelegramIdentity; bot_user?: TelegramIdentity };
}
interface CallbackQuery {
  id: string;
  from: TelegramIdentity;
  message?: Message;
  data?: string;
}
interface Update {
  message?: Message;
  callback_query?: CallbackQuery;
  /** Someone created a bot through the Botsmith bot (Managed Bots): `user` made it, `bot_user` is the new bot */
  managed_bot?: { user: TelegramIdentity; bot_user: TelegramIdentity };
}

type Button = { text: string; callback_data?: string; web_app?: { url: string }; url?: string };

const TOKEN_PATTERN = /^\d{6,12}:[A-Za-z0-9_-]{30,}$/;

export const builderToken = () => process.env.BUILDER_BOT_TOKEN;

/** Secret Telegram must echo on every builder webhook call; derived so there's nothing extra to configure. */
export function builderWebhookSecret(): string {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET ?? process.env.ENCRYPTION_KEY ?? '')
    .update(`builder:${builderToken() ?? ''}`)
    .digest('hex');
}

const webUrl = () => (process.env.WEB_URL ?? process.env.API_URL ?? '').replace(/\/$/, '');

/** Mini App link that signs the person in and opens a page of the dashboard. */
// Using Botsmith from Telegram means agreeing to the same terms as signing up on the website
const legalNote = () =>
  webUrl() ? `\n\nBy using Botsmith you agree to the <a href="${webUrl()}/terms">terms</a> and <a href="${webUrl()}/privacy">privacy policy</a>.` : '';
const appUrl = (path = '/dashboard') => `${webUrl()}/tg?next=${encodeURIComponent(path)}`;
const openApp = (text: string, path?: string): Button => ({ text, web_app: { url: appUrl(path) } });

const HELP = [
  'I help you build a Telegram bot, no code needed. 🤖',
  '',
  '<b>How it works</b>',
  '1. Tap <b>Build a bot</b> and say what it is for',
  '2. Pick a starting point and make it yours: menus, questions, forms, payments or a Mini App',
  '3. Try it in the test chat, then press <b>Publish to Telegram</b>. Only then do you need a token from @BotFather, and Botsmith walks you through it',
  '',
  '<b>Already made a bot in @BotFather?</b>',
  'Send me its token and I connect it right away.',
  '',
  '<b>Commands</b>',
  '/mybots: your bots and drafts',
  '/newbot: connect a bot you already made',
  '/app: open Botsmith',
  '/help: this message',
].join('\n');

const builderBotRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/', async (request, reply) => {
    const token = builderToken();
    const secret = request.headers['x-telegram-bot-api-secret-token'];
    if (!token || typeof secret !== 'string' || !safeEqual(secret, builderWebhookSecret())) {
      return reply.status(401).send({ ok: false });
    }
    try {
      const update = request.body as Update & { update_id?: number };
      // A resend of an update already handled (Telegram retries slow answers): skip it
      if (await claimUpdate(fastify.prisma, 'builder', update?.update_id)) await handleUpdate(fastify, token, update);
    } catch (err) {
      fastify.log.error({ err }, 'Builder bot update failed');
    }
    return reply.send({ ok: true });
  });
};

type Send = (chatId: number, text: string, keyboard?: Button[][]) => Promise<unknown>;

const LINK_EXPIRED = '⌛ This link has expired. Open Botsmith on the website, go to Your account and tap Connect Telegram again.';

/** Someone opened the website's Connect Telegram link: say which account it is for and ask before attaching anything */
async function offerLink(fastify: FastifyInstance, send: Send, chatId: number, code: string) {
  const accountId = readLinkCode(code);
  const account = accountId ? await fastify.prisma.user.findUnique({ where: { id: accountId }, select: { email: true, telegramId: true } }) : null;
  if (!account) return void (await send(chatId, LINK_EXPIRED));
  if (account.telegramId) return void (await send(chatId, 'That Botsmith account already has a Telegram connected.'));
  const which = maskEmail(account.email);
  await send(
    chatId,
    `🔗 Connect this Telegram to the Botsmith account ${which ? `<b>${escapeHtml(which)}</b>` : 'you asked for'}?\n\n` +
      'After that you can sign in on the website with Google or with Telegram, and it is the same account. Any bots you made here move to it.',
    [[{ text: '✅ Yes, connect', callback_data: `lk:y:${code}` }, { text: '✖ Cancel', callback_data: 'lk:n' }]],
  );
}

const LINK_PROBLEM: Record<Exclude<LinkResult, { ok: true }>['reason'], string> = {
  'not-found': LINK_EXPIRED,
  'already-linked': 'This Telegram is already connected to that account. Nothing to do.',
  'other-telegram': 'That Botsmith account already has a different Telegram connected, so I left everything as it was.',
  'other-account': 'This Telegram is already part of another Botsmith account that has its own sign-in, so I cannot join the two. Nothing was changed.',
  'both-billing': 'Both accounts have their own subscription, so I cannot join them yet. Nothing was changed. Cancel one of the subscriptions and try again.',
};

/** The buttons under the offer: Yes attaches this Telegram to the account, Cancel leaves everything as it was */
async function answerLink(fastify: FastifyInstance, send: Send, chatId: number, from: TelegramIdentity, data: string) {
  const [, answer, code = ''] = data.split(':');
  if (answer !== 'y') return void (await send(chatId, 'Okay, nothing was changed.'));
  const accountId = readLinkCode(code);
  if (!accountId) return void (await send(chatId, LINK_EXPIRED));
  const result = await linkTelegramToAccount(fastify, accountId, from);
  if (!result.ok) return void (await send(chatId, LINK_PROBLEM[result.reason]));
  await send(
    chatId,
    '✅ Connected! You can now sign in to Botsmith on the website with Google or with Telegram. It is the same account.' +
      (result.movedBots ? `\n\n${result.movedBots === 1 ? 'The bot' : `The ${result.movedBots} bots`} you made here now belong to that account.` : ''),
    webUrl() ? [[{ text: '🌐 Open your account', url: `${webUrl()}/account` }]] : undefined,
  );
}

async function handleUpdate(fastify: FastifyInstance, token: string, update: Update) {
  const send = (chatId: number, text: string, keyboard?: Button[][]) =>
    botApi(token, 'sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    });

  // An update of a kind this bot does not handle: write down its name, so a managed bot that arrives under another name shows up
  const kinds = Object.keys(update).filter((k) => k !== 'update_id');
  if (!kinds.some((k) => ['message', 'callback_query', 'managed_bot'].includes(k))) {
    return void (await noteManagedEvent(fastify.prisma, 'other', 0, undefined, `unhandled update: ${kinds.join(', ') || 'empty'}`));
  }

  // A bot was created for someone through "Create my bot in Telegram": connect it to the draft that was waiting.
  // Telegram reports it as a managed_bot update, and also as a service message in the chat with the Botsmith bot.
  const created =
    update.managed_bot
      ? { source: 'update', creator: update.managed_bot.user, botUser: update.managed_bot.bot_user }
      : update.message?.managed_bot_created && update.message.from
        ? { source: 'message', creator: update.message.from, botUser: update.message.managed_bot_created.bot ?? update.message.managed_bot_created.bot_user }
        : null;
  if (created) {
    if (!created.botUser) return void (await noteManagedEvent(fastify.prisma, created.source, created.creator.id, undefined, 'failed: no bot in the update'));
    const { creator, botUser } = created;
    const claimed = await claimManagedBot(
      fastify.prisma,
      { creatorId: creator.id, botUser: { id: botUser.id, username: botUser.username } },
      {
        getToken: (botUserId) => botApi<string>(token, 'getManagedBotToken', { user_id: botUserId }),
        goLive: (draft, botToken, startFresh) => goLive(fastify, draft, botToken, startFresh),
      },
    );
    await noteManagedEvent(fastify.prisma, created.source, creator.id, botUser.username, claimed.ok ? 'connected' : claimed.reason === 'failed' ? `failed: ${claimed.message ?? 'unknown'}` : claimed.reason);
    if (claimed.ok) {
      const handle = claimed.bot.username ? `@${claimed.bot.username}` : claimed.bot.name;
      // Only reachable if the person has talked to the Botsmith bot; the website shows it going live either way
      await send(creator.id, `🎉 <b>${escapeHtml(handle)}</b> is live! It is your bot, and everything you built is on it.`, [
        [openApp('🤖 Open my bot', `/bots/${claimed.bot.id}`)],
        [openApp('💬 Chat builder', `/bots/${claimed.bot.id}/flow`), openApp('📱 Mini App builder', `/bots/${claimed.bot.id}/app`)],
      ]).catch(() => undefined);
    } else if (claimed.reason === 'failed') {
      fastify.log.warn({ message: claimed.message }, 'Builder bot: managed bot could not be connected');
      await send(creator.id, `❌ I could not connect your new bot${claimed.message ? `: ${escapeHtml(claimed.message)}` : ''}. Open Botsmith and paste its key instead.`, [[openApp('Open Botsmith')]]).catch(() => undefined);
    }
    return;
  }

  if (update.callback_query) {
    const cb = update.callback_query;
    await botApi(token, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => undefined);
    const chatId = cb.message?.chat.id;
    if (!chatId) return;
    const user = await upsertTelegramUser(fastify, cb.from);
    // The buttons of "Connect Telegram" (lk:y:<code> to confirm, lk:n to cancel)
    if (cb.data?.startsWith('lk:')) return void (await answerLink(fastify, send, chatId, cb.from, cb.data));
    const [action, botId] = (cb.data ?? '').split(':');
    const bot = botId ? await fastify.prisma.bot.findFirst({ where: accessibleBot(botId, user.id) }) : null;
    if (!bot) return void (await send(chatId, 'I could not find that bot. Send /mybots to see your bots.'));

    if (action === 'on') {
      try {
        await activateBot(fastify, bot);
        await send(chatId, `✅ @${bot.username ?? bot.name} is on.`);
      } catch (err) {
        await send(chatId, `Could not switch it on: ${escapeHtml(err instanceof Error ? err.message : 'unknown error')}`);
      }
    } else if (action === 'off') {
      await pauseBot(fastify, bot);
      await send(chatId, `⏸ @${bot.username ?? bot.name} is paused. It won't answer until you switch it on.`);
    } else if (action === 'stats') {
      await send(chatId, await statsText(fastify, bot));
    }
    return;
  }

  const msg = update.message;
  if (!msg?.from || !msg.text) return;
  // Bot management happens in private chat only, so tokens are never posted in groups
  if (msg.chat.type !== 'private') return;
  const chatId = msg.chat.id;
  const text = msg.text.trim();
  const user = await upsertTelegramUser(fastify, msg.from);

  if (TOKEN_PATTERN.test(text)) {
    // Don't leave the token sitting in the chat history
    await botApi(token, 'deleteMessage', { chat_id: chatId, message_id: msg.message_id }).catch(() => undefined);
    let bot: Bot;
    let joined = false;
    try {
      ({ bot, joined } = await createBotForUser(fastify, user.id, text));
    } catch (err) {
      const message = err instanceof BotError ? err.message : 'Something went wrong. Try again in a minute.';
      if (!(err instanceof BotError)) fastify.log.error({ err }, 'Builder bot: create failed');
      return void (await send(chatId, `❌ ${escapeHtml(message)}`, [[openApp('Open Botsmith')]]));
    }
    const handle = bot.username ? `@${bot.username}` : bot.name;
    // Already in Botsmith under another account: you now share it, nothing else changes
    if (joined) {
      return void (await send(
        chatId,
        `🤝 <b>${escapeHtml(handle)}</b> was already set up in another Botsmith account. You now share it: you both edit the same bot.`,
        [[openApp('🤖 Open my bot', `/bots/${bot.id}`)]],
      ));
    }
    try {
      bot = await activateBot(fastify, bot);
    } catch (err) {
      fastify.log.warn({ err }, 'Builder bot: activate failed');
    }
    return void (await send(
      chatId,
      `🎉 <b>${escapeHtml(handle)}</b> is connected${bot.isActive ? ' and live' : ''}!\n\n` +
        'Tap <b>Open builder</b> to design what it says, or start from a template. ' +
        "I'll message you here when someone leaves a lead, pays, or asks for a person.",
      [[openApp('🛠 Open builder', `/bots/${bot.id}/flow`)], [openApp('📱 Build a Mini App', `/bots/${bot.id}/app`)]],
    ));
  }

  const command = text.split(/\s+/)[0]!.replace(/@\w+$/, '').toLowerCase();
  switch (command) {
    case '/start':
    case '/help':
      // Sent by the website's "Connect Telegram" button: asks to attach this Telegram to the account that made the link
      if (command === '/start' && text.split(/\s+/)[1]?.startsWith('link_')) {
        return void (await offerLink(fastify, send, chatId, text.split(/\s+/)[1]!.slice('link_'.length)));
      }
      // Sent by the website's "Continue with Telegram" button: a link that signs this person in there
      if (command === '/start' && text.split(/\s+/)[1] === 'login' && webUrl()) {
        return void (await send(chatId, '🔐 Tap the button to finish signing in to Botsmith on the website. The link works for 5 minutes.' + legalNote(), [
          [{ text: '🔓 Sign in to Botsmith', url: `${webUrl()}/tg-login?code=${makeLoginCode(user.id)}` }],
        ]));
      }
      return void (await send(chatId, `Hi ${escapeHtml(msg.from.first_name ?? 'there')}! ${HELP}${legalNote()}`, [
        [openApp('🚀 Build a bot', '/welcome')],
        [openApp('📂 Your bots')],
      ]));
    case '/newbot':
      return void (await send(
        chatId,
        'Building something new? Tap <b>Build a bot</b>: you only need a token when you publish, and Botsmith guides you then.\n\n' +
          'Already made a bot?\n1. Open @BotFather and send /newbot, or pick your bot and tap API Token\n2. Send me the token (it looks like <code>123456:ABC-DEF…</code>)',
        [[openApp('🚀 Build a bot', '/welcome')], [{ text: '🤖 Open BotFather', url: 'https://t.me/BotFather' }]],
      ));
    case '/app':
      return void (await send(chatId, 'Everything in one place:', [[openApp('🚀 Open Botsmith')]]));
    case '/mybots': {
      const bots = await fastify.prisma.bot.findMany({ where: accessibleBots(user.id), orderBy: { createdAt: 'asc' } });
      if (!bots.length) return void (await send(chatId, 'You have no bots yet. Tap below to build your first one.', [[openApp('🚀 Build a bot', '/welcome')]]));
      for (const bot of bots) {
        const handle = bot.username ? `@${bot.username}` : bot.name;
        // A draft isn't on Telegram yet: it gets a Publish button instead of on/off
        if (bot.isDemo) {
          await send(chatId, `<b>${escapeHtml(bot.name)}</b> · 📝 draft, not live yet`, [
            [openApp('🛠 Builder', `/bots/${bot.id}/flow`), openApp('🚀 Publish', `/bots/${bot.id}?publish=1`)],
          ]);
          continue;
        }
        await send(chatId, `<b>${escapeHtml(handle)}</b> · ${bot.isActive ? '🟢 live' : '⏸ paused'}`, [
          [openApp('🛠 Builder', `/bots/${bot.id}/flow`), openApp('💬 Inbox', `/bots/${bot.id}/inbox`)],
          [
            bot.isActive ? { text: '⏸ Pause', callback_data: `off:${bot.id}` } : { text: '▶️ Switch on', callback_data: `on:${bot.id}` },
            { text: '📊 Stats', callback_data: `stats:${bot.id}` },
          ],
        ]);
      }
      return;
    }
    default:
      return void (await send(
        chatId,
        'To connect a bot you already made, send me its token from @BotFather. To build a new one, tap below. To manage your bots, send /mybots.',
        [[openApp('🚀 Build a bot', '/welcome')]],
      ));
  }
}

async function statsText(fastify: FastifyInstance, bot: Bot): Promise<string> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [people, newPeople, messages, submissions, stars] = await Promise.all([
    fastify.prisma.botUser.count({ where: { botId: bot.id } }),
    fastify.prisma.botUser.count({ where: { botId: bot.id, firstSeenAt: { gte: weekAgo } } }),
    fastify.prisma.message.count({ where: { botId: bot.id, createdAt: { gte: weekAgo } } }),
    fastify.prisma.submission.count({ where: { botId: bot.id, createdAt: { gte: weekAgo } } }),
    fastify.prisma.payment.aggregate({ where: { botId: bot.id, createdAt: { gte: weekAgo } }, _sum: { amount: true } }),
  ]);
  return [
    `📊 <b>${escapeHtml(bot.username ? `@${bot.username}` : bot.name)}</b>, last 7 days`,
    `People: ${people} (${newPeople} new)`,
    `Messages: ${messages}`,
    `Form answers: ${submissions}`,
    `Stars earned: ${stars._sum.amount ?? 0} ⭐`,
  ].join('\n');
}

/**
 * Points the Botsmith bot at this server and sets its commands and menu button.
 * Safe to repeat; runs in the background when the server starts.
 */
export async function setupBuilderBot(fastify: FastifyInstance): Promise<void> {
  const token = builderToken();
  const api = process.env.API_URL;
  if (!token || !api?.startsWith('https://')) return;
  try {
    await botApi(token, 'setWebhook', {
      url: `${api.replace(/\/$/, '')}/webhook/builder`,
      secret_token: builderWebhookSecret(),
      allowed_updates: ['message', 'callback_query', 'managed_bot'],
    });
    await botApi(token, 'setMyCommands', {
      commands: [
        { command: 'mybots', description: 'Your bots' },
        { command: 'newbot', description: 'Connect a bot you made' },
        { command: 'app', description: 'Open Botsmith' },
        { command: 'help', description: 'How it works' },
      ],
    });
    await botApi(token, 'setChatMenuButton', {
      menu_button: { type: 'web_app', text: 'Botsmith', web_app: { url: appUrl() } },
    });
  } catch (err) {
    fastify.log.warn({ err }, 'Builder bot setup failed');
  }
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export default builderBotRoutes;
