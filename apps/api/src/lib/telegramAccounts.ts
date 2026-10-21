import type { FastifyInstance } from 'fastify';
import type { User } from '@hob/db';

export interface TelegramIdentity {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

const displayName = (t: TelegramIdentity) =>
  [t.first_name, t.last_name].filter(Boolean).join(' ') || (t.username ? `@${t.username}` : `Telegram user ${t.id}`);

/** Finds or creates the Botsmith account that belongs to a Telegram user. */
export async function upsertTelegramUser(fastify: FastifyInstance, t: TelegramIdentity): Promise<User> {
  return fastify.prisma.user.upsert({
    where: { telegramId: String(t.id) },
    update: { telegramName: displayName(t) },
    create: { telegramId: String(t.id), telegramName: displayName(t) },
  });
}

export type LinkResult = { ok: true } | { ok: false; reason: 'expired' | 'other_telegram' | 'has_data' };

/**
 * Ties a Telegram account to an existing Botsmith account (one made with email or Google), so both
 * sign-ins open the same account. Opening Botsmith from Telegram may already have made a bare account
 * for this Telegram user; it is removed only when it holds nothing of its own (no bots, shared bots or billing).
 */
export async function linkTelegram(fastify: FastifyInstance, userId: string, t: TelegramIdentity): Promise<LinkResult> {
  const target = await fastify.prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, reason: 'expired' };
  const telegramId = String(t.id);
  if (target.telegramId === telegramId) return { ok: true };
  if (target.telegramId) return { ok: false, reason: 'other_telegram' };

  const bare = await fastify.prisma.user.findUnique({
    where: { telegramId },
    include: { _count: { select: { bots: true, botMemberships: true } }, billing: { select: { userId: true } } },
  });
  if (bare && (bare._count.bots || bare._count.botMemberships || bare.billing || bare.plan !== 'FREE' || bare.email || bare.googleId)) {
    return { ok: false, reason: 'has_data' };
  }
  await fastify.prisma.$transaction([
    ...(bare ? [fastify.prisma.user.delete({ where: { id: bare.id } })] : []),
    fastify.prisma.user.update({ where: { id: target.id }, data: { telegramId, telegramName: displayName(t) } }),
  ]);
  return { ok: true };
}
