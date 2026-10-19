import type { FastifyInstance } from 'fastify';
import type { Plan } from '@hob/db';
import { ACTIVE_DAYS, PLANS, type PlanInfo } from '@hob/flow';

// Plan rules come from @hob/flow plans.ts, which the website shows too.

export const planInfo = (plan: Plan | null | undefined): PlanInfo => PLANS[plan ?? 'FREE'];

/** JSON can't carry Infinity, so unlimited bots is sent as null. */
export const botLimit = (plan: Plan): number | null => planInfo(plan).bots;

export const activeSince = (now = Date.now()) => new Date(now - ACTIVE_DAYS * 86_400_000);

/** Telegram Stars the owner's bots earned in the last 30 days (flow payments, Mini App sales, memberships). */
export async function starsEarned(fastify: FastifyInstance, userId: string): Promise<number> {
  const sum = await fastify.prisma.payment.aggregate({
    where: { currency: 'XTR', createdAt: { gte: activeSince() }, bot: { userId } },
    _sum: { amount: true },
  });
  return sum._sum.amount ?? 0;
}

/** Different people (by Telegram account) who used any of the owner's bots in the last 30 days. */
export async function monthlyPeople(fastify: FastifyInstance, userId: string): Promise<number> {
  const [row] = await fastify.prisma.$queryRaw<{ n: bigint }[]>`
    SELECT count(DISTINCT u."telegramUserId") AS n
    FROM "BotUser" u JOIN "Bot" b ON b.id = u."botId"
    WHERE b."userId" = ${userId} AND u."lastSeenAt" >= ${activeSince()}`;
  return Number(row?.n ?? 0);
}

/**
 * Whether a bot may start serving someone who hasn't used the owner's bots this month.
 * Limits are only enforced once paid plans can be bought (PLAN_LIMITS_ENFORCED=true);
 * people already active this month are always served.
 */
export async function canServeNewPerson(fastify: FastifyInstance, userId: string, plan: Plan): Promise<boolean> {
  const limit = planInfo(plan).peopleLimit;
  if (process.env.PLAN_LIMITS_ENFORCED !== 'true' || limit === null) return true;
  return (await monthlyPeople(fastify, userId)) < limit;
}
