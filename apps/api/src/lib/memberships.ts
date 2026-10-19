import type { FastifyInstance } from 'fastify';
import type { Flow } from '@hob/flow';
import { decryptToken } from './crypto.js';
import { botApi, createInvoiceLink, sendFlowMessage } from './telegram.js';
import { notifyOwner } from './runtime.js';

// Paid memberships: monthly Telegram Stars subscriptions from a Membership block.
// Members get a one-time invite link to the members-only chat; when Telegram stops
// renewing, the scheduler removes them.

export const MEMBERSHIP_PERIOD_SECONDS = 30 * 24 * 3600;
const DAY_MS = 86_400_000;
// Telegram charges renewals at the expiry time; give the update time to arrive
const GRACE_MS = 3 * 3600_000;
export const MEMBER_TAG = 'member';

export interface SuccessfulPayment {
  currency: string;
  total_amount: number;
  invoice_payload: string;
  telegram_payment_charge_id: string;
  subscription_expiration_date?: number;
  is_recurring?: boolean;
  is_first_recurring?: boolean;
}

const formatDate = (d: Date) => d.toUTCString().replace(/ \d\d:\d\d:\d\d GMT$/, '');

/** Sends the "Subscribe" button for a Membership block. */
export async function sendMembershipOffer(
  token: string,
  chatId: number | string,
  offer: { title: string; description: string; amount: number; payload: string },
) {
  const link = await createInvoiceLink(token, { ...offer, subscriptionPeriod: MEMBERSHIP_PERIOD_SECONDS });
  await sendFlowMessage(token, chatId, {
    text: `⭐ ${offer.title}\n\n${offer.description}\n\n${offer.amount} Stars a month. Cancel any time in Telegram.`,
    buttons: [{ label: `Subscribe for ${offer.amount} ⭐ a month`, url: link }],
    keyboard: 'inline',
  });
}

/**
 * Records a membership payment: the first one, or a monthly renewal. Returns true
 * for renewals, which shouldn't run the flow again.
 */
export async function recordMembershipPayment(
  fastify: FastifyInstance,
  bot: { id: string; name: string; adminChatId: string | null; user: { telegramId: string | null } },
  token: string,
  botUser: { id: string; telegramUserId: string; firstName: string | null; tags: string[] },
  payment: SuccessfulPayment,
  flow: Flow | null,
): Promise<{ renewal: boolean }> {
  const nodeId = payment.invoice_payload.slice(2);
  const node = flow?.nodes.find((n) => n.id === nodeId);
  const block = node?.type === 'membership' ? node : null;
  const expiresAt = payment.subscription_expiration_date
    ? new Date(payment.subscription_expiration_date * 1000)
    : new Date(Date.now() + MEMBERSHIP_PERIOD_SECONDS * 1000);
  const renewal = !!payment.is_recurring && !payment.is_first_recurring;

  const existing = await fastify.prisma.membership.findUnique({ where: { botUserId_nodeId: { botUserId: botUser.id, nodeId } } });
  const membership = await fastify.prisma.membership.upsert({
    where: { botUserId_nodeId: { botUserId: botUser.id, nodeId } },
    update: { status: 'ACTIVE', renews: true, expiresAt, chargeId: payment.telegram_payment_charge_id, amount: payment.total_amount },
    create: {
      botId: bot.id,
      botUserId: botUser.id,
      nodeId,
      title: block?.title ?? 'Membership',
      amount: payment.total_amount,
      chatId: block?.chatId ?? null,
      expiresAt,
      chargeId: payment.telegram_payment_charge_id,
    },
  });
  if (!botUser.tags.includes(MEMBER_TAG)) {
    await fastify.prisma.botUser.update({ where: { id: botUser.id }, data: { tags: { push: MEMBER_TAG } } });
    botUser.tags.push(MEMBER_TAG);
  }

  // A renewal of a membership that was still running: just say thanks
  if (renewal && existing?.status === 'ACTIVE') {
    await botApi(token, 'sendMessage', {
      chat_id: botUser.telegramUserId,
      text: `✅ Your ${membership.title} membership was renewed. Next payment: ${formatDate(expiresAt)}.`,
    }).catch(() => undefined);
    return { renewal: true };
  }

  if (membership.chatId) await sendInvite(fastify, token, membership.chatId, botUser.telegramUserId);
  const who = botUser.firstName ?? 'Someone';
  await notifyOwner(
    { token, adminChatId: bot.adminChatId, ownerTelegramId: bot.user.telegramId, botName: bot.name },
    `${who} became a paying member: ${membership.title}, ${payment.total_amount} ⭐ a month`,
  ).catch(() => undefined);
  return { renewal: false };
}

/** Sends a single-use invite link to the members-only chat. */
async function sendInvite(fastify: FastifyInstance, token: string, telegramChatDbId: string, telegramUserId: string) {
  const chat = await fastify.prisma.telegramChat.findUnique({ where: { id: telegramChatDbId } });
  if (!chat) return;
  // Someone who was removed when a past membership ended must be unbanned to rejoin
  await botApi(token, 'unbanChatMember', { chat_id: chat.chatId, user_id: telegramUserId, only_if_banned: true }).catch(() => undefined);
  try {
    const invite = await botApi<{ invite_link: string }>(token, 'createChatInviteLink', {
      chat_id: chat.chatId,
      name: 'Botsmith membership',
      member_limit: 1,
      expire_date: Math.floor((Date.now() + DAY_MS) / 1000),
    });
    await botApi(token, 'sendMessage', {
      chat_id: telegramUserId,
      text: `🎉 You're in! Join ${chat.title} with this link. It works once and for 24 hours:\n${invite.invite_link}`,
    });
  } catch (err) {
    fastify.log.warn({ err, chatId: chat.chatId }, 'Membership invite failed');
  }
}

/** Scheduler: ends memberships Telegram didn't renew, and removes those people from the chat. */
export async function expireMemberships(fastify: FastifyInstance, now = new Date(), deadline = Date.now() + 10_000): Promise<number> {
  const due = await fastify.prisma.membership.findMany({
    where: { status: 'ACTIVE', expiresAt: { lt: new Date(now.getTime() - GRACE_MS) } },
    include: { bot: true, botUser: true },
    take: 50,
  });
  let ended = 0;
  for (const m of due) {
    if (Date.now() > deadline) break;
    const claimed = await fastify.prisma.membership.updateMany({
      where: { id: m.id, status: 'ACTIVE', expiresAt: m.expiresAt },
      data: { status: 'EXPIRED' },
    });
    if (!claimed.count) continue;
    ended++;
    const token = decryptToken(m.bot.token);
    if (m.chatId) {
      const chat = await fastify.prisma.telegramChat.findUnique({ where: { id: m.chatId } });
      if (chat) {
        // Ban then unban: removes them without blocking a future rejoin
        await botApi(token, 'banChatMember', { chat_id: chat.chatId, user_id: m.botUser.telegramUserId }).catch(() => undefined);
        await botApi(token, 'unbanChatMember', { chat_id: chat.chatId, user_id: m.botUser.telegramUserId, only_if_banned: true }).catch(
          () => undefined,
        );
      }
    }
    const stillMember = await fastify.prisma.membership.count({ where: { botUserId: m.botUserId, status: 'ACTIVE' } });
    if (!stillMember) {
      await fastify.prisma.botUser.update({
        where: { id: m.botUserId },
        data: { tags: m.botUser.tags.filter((t) => t !== MEMBER_TAG) },
      });
    }
    await botApi(token, 'sendMessage', {
      chat_id: m.botUser.telegramUserId,
      text: `Your ${m.title} membership has ended. Send /start whenever you'd like to join again.`,
    }).catch(() => undefined);
  }
  return ended;
}
