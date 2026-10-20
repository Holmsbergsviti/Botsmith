import crypto from 'crypto';
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Bot } from '@hob/db';
import { BotError, activateBot, createBotForUser, pauseBot } from '../lib/botService.js';
import { upsertTelegramUser, type TelegramIdentity } from '../lib/telegramAccounts.js';
import { botApi } from '../lib/telegram.js';
import { accessibleBot, accessibleBots } from '../lib/access.js';

// The Botsmith bot itself: people create and manage their bots by chatting with it,
// and open the builders as a Mini App. Enabled when BUILDER_BOT_TOKEN is set.

interface Message {
  message_id: number;
  from?: TelegramIdentity;
  chat: { id: number; type: string };
  text?: string;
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
  'I build Telegram bots for you, no code needed. 🤖',
  '',
  '<b>Make a bot</b>',
  '1. Open @BotFather and send /newbot',
  '2. Pick a name and a username',
  '3. Copy the token BotFather gives you and send it to me',
  '',
  'I connect it right away. Then tap <b>Open builder</b> to design what it says: menus, questions, forms, payments, Mini Apps.',
  '',
  '<b>Commands</b>',
  '/newbot: how to add a bot',
  '/mybots: your bots, switch them on or off, open the builder',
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
      await handleUpdate(fastify, token, request.body as Update);
    } catch (err) {
      fastify.log.error({ err }, 'Builder bot update failed');
    }
    return reply.send({ ok: true });
  });
};

async function handleUpdate(fastify: FastifyInstance, token: string, update: Update) {
  const send = (chatId: number, text: string, keyboard?: Button[][]) =>
    botApi(token, 'sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    });

  if (update.callback_query) {
    const cb = update.callback_query;
    await botApi(token, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => undefined);
    const chatId = cb.message?.chat.id;
    if (!chatId) return;
    const user = await upsertTelegramUser(fastify, cb.from);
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
        [[openApp('🛠 Open builder', `/bots/${bot.id}/flow`)]],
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
      return void (await send(chatId, `Hi ${escapeHtml(msg.from.first_name ?? 'there')}! ${HELP}${legalNote()}`, [
        [openApp('🚀 Open Botsmith')],
        [{ text: '🤖 Open BotFather', url: 'https://t.me/BotFather' }],
      ]));
    case '/newbot':
      return void (await send(
        chatId,
        '1. Open @BotFather and send /newbot\n2. Choose a name and a username ending in "bot"\n3. Send me the token it gives you (it looks like <code>123456:ABC-DEF…</code>)',
        [[{ text: '🤖 Open BotFather', url: 'https://t.me/BotFather' }]],
      ));
    case '/app':
      return void (await send(chatId, 'Everything in one place:', [[openApp('🚀 Open Botsmith')]]));
    case '/mybots': {
      const bots = await fastify.prisma.bot.findMany({ where: accessibleBots(user.id), orderBy: { createdAt: 'asc' } });
      if (!bots.length) return void (await send(chatId, 'You have no bots yet. Send /newbot to see how to add one.'));
      for (const bot of bots) {
        const handle = bot.username ? `@${bot.username}` : bot.name;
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
        "To add a bot, send me its token from @BotFather. To manage your bots, send /mybots or open Botsmith.",
        [[openApp('🚀 Open Botsmith')]],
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
      allowed_updates: ['message', 'callback_query'],
    });
    await botApi(token, 'setMyCommands', {
      commands: [
        { command: 'mybots', description: 'Your bots' },
        { command: 'newbot', description: 'Add a bot' },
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
