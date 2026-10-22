import type { FastifyInstance } from 'fastify';
import { displayName, type TelegramIdentity } from './telegramAccounts.js';

// Connecting a Telegram account to a Botsmith account that was made another way (Google, email). If that Telegram
// account already made bots in Botsmith, they move over, so nothing is lost and there is one account in the end.

/**
 * What to do with one kind of rows the other account has, when moving them to this one: rows whose key this
 * account already has are dropped (it has them already), the rest move.
 */
export function splitRows<T extends { id: string }>(theirs: T[], key: (row: T) => string, taken: Iterable<string>): { move: string[]; drop: string[] } {
  const have = new Set(taken);
  const move: string[] = [];
  const drop: string[] = [];
  for (const row of theirs) {
    const k = key(row);
    if (have.has(k)) drop.push(row.id);
    else {
      have.add(k);
      move.push(row.id);
    }
  }
  return { move, drop };
}

/** The better of two plans, so what one account paid for is not lost */
export const betterPlan = <P extends 'FREE' | 'GROW'>(a: P, b: P): P => (a === 'GROW' || b === 'GROW' ? ('GROW' as P) : a);

/** "ana@gmail.com" as "a***@gmail.com", so the chat shows which account without giving the address away */
export function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [name = '', domain = ''] = email.split('@');
  return domain ? `${name.slice(0, 1)}***@${domain}` : null;
}

export type LinkResult =
  | { ok: true; movedBots: number }
  | { ok: false; reason: 'not-found' | 'already-linked' | 'other-telegram' | 'other-account' | 'both-billing' };

export async function linkTelegramToAccount(fastify: FastifyInstance, accountId: string, tg: TelegramIdentity): Promise<LinkResult> {
  const telegramId = String(tg.id);
  return fastify.prisma.$transaction(async (tx): Promise<LinkResult> => {
    const account = await tx.user.findUnique({ where: { id: accountId }, include: { billing: true } });
    if (!account) return { ok: false, reason: 'not-found' };
    if (account.telegramId === telegramId) return { ok: false, reason: 'already-linked' };
    if (account.telegramId) return { ok: false, reason: 'other-telegram' };

    const other = await tx.user.findUnique({ where: { telegramId }, include: { billing: true } });
    let movedBots = 0;
    if (other) {
      // Only an account that was made through Telegram can be merged: one with its own sign-in is somebody's real account
      if (other.email || other.googleId || other.passwordHash) return { ok: false, reason: 'other-account' };
      if (other.billing && account.billing) return { ok: false, reason: 'both-billing' };

      // Free the Telegram id for this account, then move everything the other account had
      await tx.user.update({ where: { id: other.id }, data: { telegramId: null } });
      movedBots = (await tx.bot.updateMany({ where: { userId: other.id }, data: { userId: account.id } })).count;

      const owned = (await tx.bot.findMany({ where: { userId: account.id }, select: { id: true } })).map((b) => b.id);
      const mine = (await tx.botMember.findMany({ where: { userId: account.id }, select: { botId: true } })).map((m) => m.botId);
      const members = splitRows(await tx.botMember.findMany({ where: { userId: other.id } }), (m) => m.botId, [...owned, ...mine]);
      await tx.botMember.deleteMany({ where: { id: { in: members.drop } } });
      await tx.botMember.updateMany({ where: { id: { in: members.move } }, data: { userId: account.id } });

      const seenKey = (s: { botId: string; area: string }) => `${s.botId}:${s.area}`;
      const mySeen = (await tx.botSeen.findMany({ where: { userId: account.id } })).map(seenKey);
      const seen = splitRows(await tx.botSeen.findMany({ where: { userId: other.id } }), seenKey, mySeen);
      await tx.botSeen.deleteMany({ where: { id: { in: seen.drop } } });
      await tx.botSeen.updateMany({ where: { id: { in: seen.move } }, data: { userId: account.id } });

      const myNotices = (await tx.notification.findMany({ where: { userId: account.id }, select: { dedupeKey: true } })).map((n) => n.dedupeKey);
      const notices = splitRows(await tx.notification.findMany({ where: { userId: other.id } }), (n) => n.dedupeKey, myNotices);
      await tx.notification.deleteMany({ where: { id: { in: notices.drop } } });
      await tx.notification.updateMany({ where: { id: { in: notices.move } }, data: { userId: account.id } });

      if (other.billing) await tx.billing.update({ where: { userId: other.id }, data: { userId: account.id } });
    }

    await tx.user.update({
      where: { id: account.id },
      data: { telegramId, telegramName: displayName(tg), plan: other ? betterPlan(account.plan, other.plan) : account.plan },
    });
    if (other) await tx.user.delete({ where: { id: other.id } });
    return { ok: true, movedBots };
  });
}

export type UnlinkResult = { ok: true } | { ok: false; reason: 'not-found' | 'not-linked' | 'only-sign-in' };

/**
 * Take the Telegram account off a Botsmith account. Refused when Telegram is the only way into the account (one
 * made through Telegram), because nobody could sign in again. Bots stay with the account.
 */
export async function unlinkTelegram(fastify: FastifyInstance, userId: string): Promise<UnlinkResult> {
  const user = await fastify.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true, email: true, googleId: true, passwordHash: true } });
  if (!user) return { ok: false, reason: 'not-found' };
  if (!user.telegramId) return { ok: false, reason: 'not-linked' };
  if (!user.email && !user.googleId && !user.passwordHash) return { ok: false, reason: 'only-sign-in' };
  await fastify.prisma.user.update({ where: { id: userId }, data: { telegramId: null, telegramName: null } });
  return { ok: true };
}
