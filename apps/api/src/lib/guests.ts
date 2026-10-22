import type { FastifyInstance } from 'fastify';
import { planInfo } from './plans.js';

// Someone can start building before they sign up. They get a guest account: a real user row with no email or
// password, found again only through the sign-in token kept in their browser. Everything they make is a practice
// bot, and when they sign up or sign in the bots move to that account. Guests cannot do anything that reaches
// Telegram, costs Botsmith money or needs a card, so a pile of unused guest accounts is only a pile of rows,
// and they are deleted once their sign-in would have run out anyway.

/** A guest's token lasts as long as everyone's (30 days), so an older guest account can never be opened again */
export const GUEST_TTL_DAYS = 30;

export const GUEST_SIGN_UP = 'Sign up to do that. Your draft comes with you.';

/**
 * Routes a guest may not use, by their path as registered (`:id` stays as written). They are the ones that connect a
 * real Telegram bot, send anything out, spend Botsmith's AI or storage, or deal with money and the account itself.
 */
const DENIED: [method: string, path: RegExp][] = [
  ['POST', /^\/api\/bots\/?$/],
  ['POST', /^\/api\/bots\/:id\/(connect|key|activate|merge|admin\/unlink|managed-link)$/],
  ['*', /^\/api\/bots\/:id\/(ai|broadcasts|channels|groups|growth|inbox|memberships)(\/|$)/],
  ['*', /^\/api\/billing(\/|$)/],
  ['POST', /^\/api\/uploads(\/|$)/],
  ['*', /^\/api\/auth\/(password|logout-all|account|telegram\/link)$/],
];

/** Whether a guest is turned away from a route. `path` is the registered route, for example "/api/bots/:id/connect". */
export const guestDenied = (method: string, path: string): boolean =>
  DENIED.some(([m, re]) => (m === '*' || m === method.toUpperCase()) && re.test(path));

/** A new guest account */
export async function createGuest(db: Pick<FastifyInstance['prisma'], 'user'>) {
  return db.user.create({ data: { isGuest: true } });
}

export type Adopted = { ok: true; moved: number } | { ok: false; reason: 'not-guest' | 'same' | 'limit' };

/**
 * Hands a guest's bots to a real account and deletes the guest. Nothing is moved if the account's plan has no room
 * for all of them, so a person never ends up with half a draft.
 */
export async function adoptGuest(
  db: FastifyInstance['prisma'],
  guestId: string,
  userId: string,
): Promise<Adopted> {
  if (guestId === userId) return { ok: false, reason: 'same' };
  const [guest, user] = await Promise.all([
    db.user.findUnique({ where: { id: guestId }, select: { isGuest: true } }),
    db.user.findUnique({ where: { id: userId }, select: { isGuest: true, plan: true } }),
  ]);
  if (!guest?.isGuest || !user || user.isGuest) return { ok: false, reason: 'not-guest' };

  return db.$transaction(async (tx) => {
    const [mine, theirs] = await Promise.all([tx.bot.count({ where: { userId } }), tx.bot.count({ where: { userId: guestId } })]);
    const limit = planInfo(user.plan).bots;
    if (limit !== null && mine + theirs > limit) return { ok: false as const, reason: 'limit' as const };
    const { count } = await tx.bot.updateMany({ where: { userId: guestId }, data: { userId } });
    await tx.user.delete({ where: { id: guestId } });
    return { ok: true as const, moved: count };
  });
}

/** Scheduler: deletes guest accounts older than their sign-in lasts, with their practice bots. Returns how many. */
export async function deleteStaleGuests(db: Pick<FastifyInstance['prisma'], 'user'>, now = Date.now()): Promise<number> {
  const { count } = await db.user.deleteMany({ where: { isGuest: true, createdAt: { lt: new Date(now - GUEST_TTL_DAYS * 86_400_000) } } });
  return count;
}
