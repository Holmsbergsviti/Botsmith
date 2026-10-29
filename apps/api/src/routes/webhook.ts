import crypto from 'crypto';
import { FastifyPluginAsync } from 'fastify';
import { allBlocks, isOneTap, TAPPED_DATA, type FlowEvent } from '@hob/flow';
import type { Plan } from '@hob/db';
import { activeSince, canServeNewPerson, planInfo } from '../lib/plans.js';
import { sendMessage, answerCallbackQuery, answerPreCheckoutQuery, botApi } from '../lib/telegram.js';
import { decryptToken } from '../lib/crypto.js';
import { loadPublishedFlow, notifyOwner, referralVars, runFlow } from '../lib/runtime.js';
import { handleListCallback, handleListReply } from '../lib/lists.js';
import { adminLinkCode } from '../lib/crypto.js';
import { loadPublishedApp } from '../lib/app.js';
import { recordVote } from '../lib/channels.js';
import { aiAnswer, aiMessageFields } from '../lib/ai.js';
import { recordMembershipPayment } from '../lib/memberships.js';
import { answerInline } from '../lib/inline.js';
import { joinGiveaway } from '../lib/giveaways.js';
import { claimUpdate } from '../lib/updates.js';
import { claimOneTap, type InlineButton } from '../lib/oneTap.js';
import { handleGroupMessage, handleJoinRequest, passCaptcha, type GroupMessage } from '../lib/groups.js';

interface TelegramFrom {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  // The person's Telegram app language, e.g. "en" or "pt-br"
  language_code?: string;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramFrom;
  chat: { id: number; type?: string };
  text?: string;
  reply_markup?: { inline_keyboard?: InlineButton[][] };
  successful_payment?: {
    currency: string;
    total_amount: number;
    invoice_payload: string;
    telegram_payment_charge_id: string;
    // Stars subscriptions (Membership blocks)
    subscription_expiration_date?: number;
    is_recurring?: boolean;
    is_first_recurring?: boolean;
  };
}

interface TelegramCallbackQuery {
  id: string;
  from: TelegramFrom;
  message?: TelegramMessage;
  data?: string;
}

interface TelegramPreCheckoutQuery {
  id: string;
  from: TelegramFrom;
  currency: string;
  total_amount: number;
  invoice_payload: string;
}

interface TelegramChatMemberUpdated {
  chat: { id: number; type: string; title?: string; username?: string };
  new_chat_member: { status: string };
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
  pre_checkout_query?: TelegramPreCheckoutQuery;
  my_chat_member?: TelegramChatMemberUpdated;
  chat_join_request?: { chat: { id: number; title?: string }; from: TelegramFrom; user_chat_id: number };
  inline_query?: { id: string; from: TelegramFrom; query: string };
}

const POWERED_BY = '\n\n_Powered by Botsmith_';
// Simple /command replies carry the Botsmith note on the Free plan only
const poweredBy = (plan: Plan) => (planInfo(plan).branding ? POWERED_BY : '');

function secretMatches(expected: string | null, received: unknown): boolean {
  if (!expected || typeof received !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/:botId', async (request, reply) => {
    const { botId } = request.params as { botId: string };
    const update = request.body as TelegramUpdate;

    const bot = await fastify.prisma.bot.findUnique({
      where: { id: botId },
      include: { commands: { orderBy: { sortOrder: 'asc' } }, user: { select: { telegramId: true, plan: true } } },
    });

    // Telegram echoes the secret we registered in setWebhook; anything else is forged
    if (!bot || !secretMatches(bot.webhookSecret, request.headers['x-telegram-bot-api-secret-token'])) {
      return reply.status(401).send({ ok: false });
    }

    const handleUpdate = async () => {
      try {
        if (!bot.isActive) return;
        // A resend of an update already handled (Telegram retries slow answers): skip it
        if (!(await claimUpdate(fastify.prisma, bot.id, update?.update_id))) return;

        let rawToken: string;
        try {
          rawToken = decryptToken(bot.token);
        } catch {
          fastify.log.error(`Failed to decrypt token for bot ${botId}`);
          return;
        }

        const flow = await loadPublishedFlow(fastify, bot.id);

        const upsertBotUser = (from: TelegramFrom) =>
          fastify.prisma.botUser.upsert({
            where: {
              botId_telegramUserId: {
                botId: bot.id,
                telegramUserId: String(from.id),
              },
            },
            update: {
              firstName: from.first_name,
              lastName: from.last_name,
              username: from.username,
              lastSeenAt: new Date(),
            },
            create: {
              botId: bot.id,
              telegramUserId: String(from.id),
              firstName: from.first_name,
              lastName: from.last_name,
              username: from.username,
            },
          });

        type BotUserRow = Awaited<ReturnType<typeof upsertBotUser>>;

        const profile = async (from: TelegramFrom, botUser: BotUserRow) => ({
          first_name: from.first_name ?? '',
          last_name: from.last_name ?? '',
          username: from.username ?? '',
          language_code: from.language_code ?? '',
          tags: botUser.tags.join(','),
          ...(await referralVars(fastify, bot.username, botUser)),
        });

        const tryFlow = async (from: TelegramFrom, botUser: BotUserRow, chatId: number, event: FlowEvent) =>
          !!flow &&
          runFlow(
            fastify,
            flow,
            {
              botId: bot.id,
              botName: bot.name,
              token: rawToken,
              chatId,
              botUserId: botUser.id,
              adminChatId: bot.adminChatId,
              ownerTelegramId: bot.user.telegramId,
              tags: botUser.tags,
              profile: await profile(from, botUser),
            },
            event,
          );

        // The bot was added to, promoted in, or removed from a channel or group
        if (update.my_chat_member) {
          const { chat, new_chat_member } = update.my_chat_member;
          if (chat.type !== 'private') {
            const isAdmin = new_chat_member.status === 'administrator';
            await fastify.prisma.telegramChat.upsert({
              where: { botId_chatId: { botId: bot.id, chatId: String(chat.id) } },
              update: { title: chat.title ?? String(chat.id), username: chat.username, type: chat.type, isAdmin },
              create: { botId: bot.id, chatId: String(chat.id), title: chat.title ?? String(chat.id), username: chat.username, type: chat.type, isAdmin },
            });
          }
          return;
        }

        // Someone typed @bot in a chat: offer the owner's inline answers
        if (update.inline_query) {
          await answerInline(rawToken, bot, update.inline_query.id, update.inline_query.query);
          return;
        }

        // Someone asked to join a group or channel through an approval link
        if (update.chat_join_request) {
          await handleJoinRequest(fastify, bot.id, rawToken, update.chat_join_request);
          return;
        }

        // Payments: Telegram asks us to confirm the order before charging
        if (update.pre_checkout_query) {
          const q = update.pre_checkout_query;
          let valid = false;
          if (q.invoice_payload.startsWith('a:')) {
            // Bought from a product block in the Mini App
            const app = await loadPublishedApp(fastify, bot.id);
            const product = (app ? allBlocks(app) : []).find((b) => b.id === q.invoice_payload.slice(2));
            valid = product?.type === 'product' && product.price === q.total_amount && q.currency === 'XTR';
          } else if (q.invoice_payload.startsWith('m:')) {
            const node = flow?.nodes.find((n) => n.id === q.invoice_payload.slice(2));
            valid = node?.type === 'membership' && node.amount === q.total_amount && q.currency === 'XTR';
          } else {
            const nodeId = q.invoice_payload.startsWith('p:') ? q.invoice_payload.slice(2) : '';
            const node = flow?.nodes.find((n) => n.id === nodeId);
            valid = node?.type === 'payment' && node.amount === q.total_amount && node.currency === q.currency;
          }
          await answerPreCheckoutQuery(rawToken, q.id, valid);
          return;
        }

        // Handle regular messages
        if (update.message) {
          const msg = update.message;
          const chatId = msg.chat.id;
          const text = msg.text ?? '';
          const from = msg.from;

          // Groups get moderation (welcome, captcha, filters, warnings); flows are one-to-one
          if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') {
            await handleGroupMessage(fastify, bot.id, rawToken, msg as GroupMessage);
            return;
          }
          if (!from) return;
          if (msg.chat.type && msg.chat.type !== 'private') return;

          // Over the plan's monthly people (once limits are enforced): keep serving people
          // already active this month, but don't take on new ones
          const known = await fastify.prisma.botUser.findUnique({
            where: { botId_telegramUserId: { botId: bot.id, telegramUserId: String(from.id) } },
            select: { lastSeenAt: true },
          });
          if ((!known || known.lastSeenAt < activeSince()) && !(await canServeNewPerson(fastify, bot.userId, bot.user.plan))) {
            fastify.log.info({ botId: bot.id }, 'Monthly people limit reached; not serving a new person');
            return;
          }

          // Someone new arriving through a referral link: /start r<inviter's Telegram id>
          const referral = /^\/start r(\d+)$/.exec(text.trim());
          const isNew = !!referral && !known;
          const botUser = await upsertBotUser(from);
          if (isNew && referral![1] !== String(from.id)) {
            const inviter = await fastify.prisma.botUser.findUnique({
              where: { botId_telegramUserId: { botId: bot.id, telegramUserId: referral![1]! } },
              select: { id: true },
            });
            if (inviter) await fastify.prisma.botUser.update({ where: { id: botUser.id }, data: { referredById: inviter.id } });
          }

          if (msg.successful_payment) {
            const p = msg.successful_payment;
            // Telegram may redeliver an update; only continue the flow once per charge
            const seen = await fastify.prisma.payment.findUnique({
              where: { telegramChargeId: p.telegram_payment_charge_id },
            });
            if (seen) return;
            await fastify.prisma.payment.create({
              data: {
                botId: bot.id,
                botUserId: botUser.id,
                // Flow payments store the payment block id; Mini App ones "app:<product id>"
                nodeId: p.invoice_payload.startsWith('a:')
                  ? `app:${p.invoice_payload.slice(2)}`
                  : p.invoice_payload.replace(/^[pm]:/, ''),
                amount: p.total_amount,
                currency: p.currency,
                telegramChargeId: p.telegram_payment_charge_id,
              },
            });
            if (p.invoice_payload.startsWith('a:')) {
              const who = [from.first_name, from.username ? `(@${from.username})` : ''].filter(Boolean).join(' ');
              await notifyOwner({ token: rawToken, adminChatId: bot.adminChatId, ownerTelegramId: bot.user.telegramId, botName: bot.name }, `${who} paid ${p.total_amount} ⭐ in your Mini App`);
            }
            if (p.invoice_payload.startsWith('m:')) {
              const { renewal } = await recordMembershipPayment(fastify, bot, rawToken, botUser, p, flow);
              if (renewal) return;
            }
            await tryFlow(from, botUser, chatId, { kind: 'payment', payload: p.invoice_payload });
            return;
          }

          // The owner links their own chat for alerts by sending /admin <code> from the dashboard
          const adminLink = /^\/admin(?:@\w+)?\s+(\S+)$/.exec(text.trim());
          if (adminLink) {
            if (adminLink[1] === adminLinkCode(bot.id)) {
              await fastify.prisma.bot.update({ where: { id: bot.id }, data: { adminChatId: String(chatId) } });
              await sendMessage(rawToken, chatId, '✅ Done! This chat will now get your Botsmith notifications.');
            } else {
              await sendMessage(rawToken, chatId, 'That code is not right. Copy it again from your bot settings.');
            }
            return;
          }

          // Log inbound message
          await fastify.prisma.message.create({
            data: {
              botId: bot.id,
              botUserId: botUser.id,
              direction: 'IN',
              text,
            },
          });

          // A list asked for something (a new item, or new text for one): this message is the answer
          if (await handleListReply({ fastify, botId: bot.id, botUserId: botUser.id, token: rawToken, chatId, flow }, text)) return;

          if (await tryFlow(from, botUser, chatId, { kind: 'text', text })) return;

          // Fall back to simple command → reply pairs
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const command = (bot.commands as any[]).find((cmd) => text.startsWith(cmd.trigger));

          let replyText: string | null = null;

          if (command) {
            replyText = command.responseText;
          } else if (text === '/start' || text.startsWith('/start ')) {
            replyText = bot.welcomeMessage;
          }

          if (replyText) {
            const outText = replyText + poweredBy(bot.user.plan);
            await sendMessage(rawToken, chatId, outText, command?.replyMarkup ?? undefined);

            await fastify.prisma.message.create({
              data: {
                botId: bot.id,
                botUserId: botUser.id,
                direction: 'OUT',
                text: outText,
              },
            });
          } else if (bot.aiEnabled && planInfo(bot.user.plan).ai && text.trim() && !text.startsWith('/')) {
            // Nothing else matched: answer with AI from what the owner wrote about their business
            await botApi(rawToken, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => undefined);
            const answer = await aiAnswer(fastify, bot, text, botUser.id);
            if (answer.ok) {
              // Plain text: AI output can contain characters Markdown would choke on
              await botApi(rawToken, 'sendMessage', { chat_id: chatId, text: answer.text });
              await fastify.prisma.message.create({
                data: { botId: bot.id, botUserId: botUser.id, direction: 'OUT', text: answer.text, ...aiMessageFields(answer.usage) },
              });
            }
          }
        }

        // Handle callback queries
        if (update.callback_query) {
          const cb = update.callback_query;
          const data = cb.data ?? '';
          const chatId = cb.message?.chat.id;
          const from = cb.from;

          // Giveaway Join button
          if (data.startsWith('g:')) {
            await answerCallbackQuery(rawToken, cb.id, await joinGiveaway(fastify, rawToken, data, from));
            return;
          }

          // Join captcha in groups
          if (data.startsWith('cap:') && cb.message) {
            const notice = await passCaptcha(fastify, bot.id, rawToken, data, from, cb.message);
            await answerCallbackQuery(rawToken, cb.id, notice);
            return;
          }

          // Vote buttons on channel posts
          if (data.startsWith('v:')) {
            const notice = await recordVote(fastify, rawToken, data, String(from.id));
            await answerCallbackQuery(rawToken, cb.id, notice ?? undefined);
            return;
          }

          // Buttons under a saved list: tick, edit, move, remove, add
          if (data.startsWith('ls:') && chatId) {
            const person = await upsertBotUser(from);
            const notice = await handleListCallback(
              { fastify, botId: bot.id, botUserId: person.id, token: rawToken, chatId, flow },
              data,
              cb.message?.message_id,
            );
            await answerCallbackQuery(rawToken, cb.id, notice);
            return;
          }

          // The ✓ left on a one-tap message after its tap
          const alreadyChosen = from.language_code?.startsWith('ru') ? 'Уже выбрано ✓' : 'Already chosen ✓';
          if (data === TAPPED_DATA) {
            await answerCallbackQuery(rawToken, cb.id, alreadyChosen);
            return;
          }
          // A one-tap message works once: a second tap of the same message is ignored
          if (flow && chatId && cb.message && isOneTap(flow, data) && !(await claimOneTap(rawToken, chatId, cb.message, data))) {
            await answerCallbackQuery(rawToken, cb.id, alreadyChosen);
            return;
          }

          // Always answer callback query to remove loading state
          await answerCallbackQuery(rawToken, cb.id);

          if (!chatId) return;

          const botUser = await upsertBotUser(from);

          if (await tryFlow(from, botUser, chatId, { kind: 'callback', data })) return;

          // Match callback data against command triggers
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const command = (bot.commands as any[]).find((cmd) => data === cmd.trigger);
          if (command) {
            const outText = command.responseText + poweredBy(bot.user.plan);
            await sendMessage(rawToken, chatId, outText, command.replyMarkup ?? undefined);

            await fastify.prisma.message.create({
              data: {
                botId: bot.id,
                botUserId: botUser.id,
                direction: 'OUT',
                text: outText,
              },
            });
          }
        }
      } catch (err) {
        fastify.log.error({ err }, 'Webhook handler error');
        // Swallow: Telegram would otherwise retry the same update
      }
    };

    // Finish the work before answering: serverless hosts (Netlify Functions)
    // stop the process once the response is sent.
    await handleUpdate();
    // Always return 200 to Telegram so it doesn't retry
    return reply.status(200).send({ ok: true });
  });
};

export default webhookRoutes;
