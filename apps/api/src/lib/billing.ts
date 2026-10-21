import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import type { Billing, Plan } from '@hob/db';
import { estimateBill, type Bill } from '@hob/flow';
import { aiAnswersThisMonth } from './ai.js';
import { monthlyPeople, starsEarned } from './plans.js';
import { addNotice } from './notices.js';

// Billing through Lemon Squeezy (merchant of record, so it handles tax and works
// from Serbia). Every account that sells or is on Grow keeps a card on file through
// a Lemon Squeezy subscription to one usage-based product priced at $0.01 per unit.
// We work out the bill ourselves (see estimateBill in @hob/flow) and report it in
// cents; Lemon Squeezy charges it at the end of each billing period.
//
// Setup is in the README ("Billing"). Without LEMONSQUEEZY_API_KEY billing is off:
// nothing is charged and selling isn't gated, which keeps local development simple.

const API = (process.env.LEMONSQUEEZY_API_URL ?? 'https://api.lemonsqueezy.com/v1').replace(/\/$/, '');

export const billingEnabled = () =>
  !!(process.env.LEMONSQUEEZY_API_KEY && process.env.LEMONSQUEEZY_STORE_ID && process.env.LEMONSQUEEZY_VARIANT_ID);

/** Subscription states in which the card is good and the owner may sell. */
const GOOD = new Set(['active', 'on_trial', 'past_due', 'cancelled']);

export class BillingError extends Error {}

async function ls<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.api+json',
      'Content-Type': 'application/vnd.api+json',
      Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new BillingError(`Lemon Squeezy answered ${res.status}`);
  return (await res.json()) as T;
}

/** Whether the owner can take payments in their bots: billing off, or a card on file in good standing. */
export function canSell(billing: Pick<Billing, 'status' | 'endsAt'> | null | undefined, now = new Date()): boolean {
  if (!billingEnabled()) return true;
  if (!billing || !GOOD.has(billing.status)) return false;
  // A cancelled subscription keeps working until the period it was paid for ends
  return billing.status !== 'cancelled' || !billing.endsAt || billing.endsAt > now;
}

export const NO_CARD_WARNING =
  "Your bot can't take payments until you add a card on your Account page. Botsmith charges a small share of what your bots sell.";

/** Whether the owner of this bot can take payments right now. */
export async function ownerCanSell(fastify: FastifyInstance, userId: string): Promise<boolean> {
  if (!billingEnabled()) return true;
  return canSell(await fastify.prisma.billing.findUnique({ where: { userId } }));
}

/**
 * A bot tried to take a payment without a card on file: tell the owner in Telegram,
 * at most once a day, so the message doesn't repeat for every customer.
 */
export async function noteBlockedSale(
  fastify: FastifyInstance,
  userId: string,
  notify: (text: string) => Promise<void>,
): Promise<void> {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const claimed = await fastify.prisma.user.updateMany({
    where: { id: userId, OR: [{ sellNoticeAt: null }, { sellNoticeAt: { lt: dayAgo } }] },
    data: { sellNoticeAt: new Date() },
  });
  if (!claimed.count) return;
  await addNotice(fastify, userId, { kind: 'card_missing', data: {}, link: '/account#plan', dedupeKey: `card_missing:${new Date().toISOString().slice(0, 10)}` });
  const web = (process.env.WEB_URL ?? process.env.API_URL ?? '').replace(/\/$/, '');
  await notify(`A customer tried to pay in your bot, but payments are off. ${NO_CARD_WARNING}\n${web}/account#plan`).catch(() => undefined);
}

/** Customers see this instead of a payment button when the owner has no card on file. */
export const PAYMENTS_OFF_TEXT = "Sorry, payments aren't available in this bot right now. Please try again later.";

/** A Lemon Squeezy checkout page where the owner saves a card (and starts Grow, if chosen). */
export async function createCheckout(user: { id: string; email: string | null }, plan: Plan): Promise<string> {
  const web = (process.env.WEB_URL ?? process.env.API_URL ?? '').replace(/\/$/, '');
  const data = await ls<{ data: { attributes: { url: string } } }>('POST', '/checkouts', {
    data: {
      type: 'checkouts',
      attributes: {
        product_options: { redirect_url: `${web}/account?billing=done#plan` },
        checkout_data: { ...(user.email ? { email: user.email } : {}), custom: { user_id: user.id, plan } },
      },
      relationships: {
        store: { data: { type: 'stores', id: String(process.env.LEMONSQUEEZY_STORE_ID) } },
        variant: { data: { type: 'variants', id: String(process.env.LEMONSQUEEZY_VARIANT_ID) } },
      },
    },
  });
  return data.data.attributes.url;
}

/** A fresh link to Lemon Squeezy's customer portal (cards, invoices, cancelling); links last 24 hours. */
export async function portalUrl(subscriptionId: string): Promise<string | null> {
  const data = await ls<{ data: { attributes: { urls?: { customer_portal?: string } } } }>('GET', `/subscriptions/${subscriptionId}`);
  return data.data.attributes.urls?.customer_portal ?? null;
}

/** Checks a webhook's X-Signature: hex HMAC-SHA256 of the raw body with the signing secret. */
export function verifyWebhook(rawBody: Buffer, signature: unknown): boolean {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!secret || typeof signature !== 'string') return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export interface SubscriptionEvent {
  meta: { event_name: string; custom_data?: { user_id?: string; plan?: string } };
  data: {
    id: string;
    attributes: {
      status: string;
      customer_id?: number | string;
      card_brand?: string | null;
      card_last_four?: string | null;
      renews_at?: string | null;
      ends_at?: string | null;
      first_subscription_item?: { id: number | string } | null;
    };
  };
}

/** Applies a Lemon Squeezy subscription webhook. Returns what happened, for logs and tests. */
export async function applySubscriptionEvent(fastify: FastifyInstance, event: SubscriptionEvent): Promise<string> {
  const name = event.meta.event_name;
  if (!name.startsWith('subscription_')) return 'ignored';
  const a = event.data.attributes;
  const subscriptionId = String(event.data.id);
  const existing = await fastify.prisma.billing.findUnique({ where: { subscriptionId } });
  const userId = existing?.userId ?? event.meta.custom_data?.user_id;
  if (!userId || !(await fastify.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) return 'unknown user';

  const fields = {
    status: a.status,
    subscriptionItemId: a.first_subscription_item ? String(a.first_subscription_item.id) : undefined,
    customerId: a.customer_id !== undefined ? String(a.customer_id) : undefined,
    cardBrand: a.card_brand || undefined,
    cardLastFour: a.card_last_four || undefined,
    renewsAt: a.renews_at ? new Date(a.renews_at) : null,
    endsAt: a.ends_at ? new Date(a.ends_at) : null,
  };
  // A paid renewal starts a new period, counted from zero
  const newPeriod = name === 'subscription_payment_success' || name === 'subscription_created';
  await fastify.prisma.billing.upsert({
    where: { userId },
    create: { userId, subscriptionId, ...fields, periodStart: new Date() },
    update: { subscriptionId, ...fields, ...(newPeriod ? { periodStart: new Date(), reportedCents: 0 } : {}) },
  });

  if (name === 'subscription_created' && event.meta.custom_data?.plan === 'GROW') {
    await fastify.prisma.user.update({ where: { id: userId }, data: { plan: 'GROW' } });
  }
  // Without a card there's no Grow
  if (a.status === 'expired' || a.status === 'unpaid') {
    await fastify.prisma.user.update({ where: { id: userId }, data: { plan: 'FREE' } });
    await addNotice(fastify, userId, { kind: 'plan_ended', data: {}, link: '/account#plan', dedupeKey: `plan_ended:${subscriptionId}:${new Date().toISOString().slice(0, 7)}` });
  }
  // Tell the owner about it in the account inbox; these notices only inform
  if (a.status === 'past_due' || a.status === 'unpaid' || a.status === 'paused') {
    await addNotice(fastify, userId, { kind: 'payment_failed', data: {}, link: '/account#plan', dedupeKey: `payment_failed:${subscriptionId}:${new Date().toISOString().slice(0, 10)}` });
  }
  if (a.status === 'cancelled' && fields.endsAt) {
    await addNotice(fastify, userId, {
      kind: 'subscription_ending',
      data: { date: fields.endsAt.toISOString() },
      link: '/account#plan',
      dedupeKey: `subscription_ending:${subscriptionId}:${fields.endsAt.toISOString().slice(0, 10)}`,
    });
  }
  return `${name}: ${a.status}`;
}

/** This period's bill for an owner, from their period start. */
export async function periodBill(fastify: FastifyInstance, userId: string, plan: Plan, since: Date): Promise<Bill> {
  const [people, stars, ai] = await Promise.all([
    monthlyPeople(fastify, userId, since),
    starsEarned(fastify, userId, since),
    aiAnswersThisMonth(fastify, userId, since),
  ]);
  return estimateBill(plan, people, stars, ai);
}

/**
 * Scheduler: reports each billed owner's period-to-date amount in cents (the
 * product's usage aggregation must be "Most recent usage during a period").
 */
export async function reportUsage(fastify: FastifyInstance): Promise<number> {
  if (!billingEnabled()) return 0;
  const accounts = await fastify.prisma.billing.findMany({
    where: { subscriptionItemId: { not: null }, status: { in: [...GOOD] } },
    include: { user: { select: { plan: true } } },
  });
  let reported = 0;
  for (const account of accounts) {
    const bill = await periodBill(fastify, account.userId, account.user.plan, account.periodStart);
    const cents = Math.round(bill.total * 100);
    if (cents === account.reportedCents) continue;
    try {
      await ls('POST', '/usage-records', {
        data: {
          type: 'usage-records',
          attributes: { quantity: cents, action: 'set' },
          relationships: { 'subscription-item': { data: { type: 'subscription-items', id: account.subscriptionItemId } } },
        },
      });
      await fastify.prisma.billing.update({ where: { userId: account.userId }, data: { reportedCents: cents, reportedAt: new Date() } });
      reported++;
    } catch (err) {
      fastify.log.warn({ err, userId: account.userId }, 'Usage report failed');
    }
  }
  return reported;
}
