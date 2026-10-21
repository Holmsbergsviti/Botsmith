import type { FastifyInstance } from 'fastify';

// "Start fresh": clear what was collected while the owner was trying the bot out, so real use starts
// from zero. Money is never touched: payment records stay, and so do people who paid or hold a
// membership, because those are real customers and the bill depends on them.

export const RESET_PARTS = ['submissions', 'chats', 'stats'] as const;
export type ResetPart = (typeof RESET_PARTS)[number];

export interface DataSummary {
  submissions: number;
  /** People who wrote to the bot, and how many messages */
  people: number;
  messages: number;
  /** Days of block statistics */
  statDays: number;
  /** Payment records: kept, shown so the owner knows */
  payments: number;
}

export async function dataSummary(fastify: FastifyInstance, botId: string): Promise<DataSummary> {
  const [submissions, people, messages, statDays, payments] = await Promise.all([
    fastify.prisma.submission.count({ where: { botId } }),
    fastify.prisma.botUser.count({ where: { botId } }),
    fastify.prisma.message.count({ where: { botId } }),
    fastify.prisma.blockStat.count({ where: { botId } }),
    fastify.prisma.payment.count({ where: { botId } }),
  ]);
  return { submissions, people, messages, statDays, payments };
}

/** Deletes the chosen parts in one go and says how much went. */
export async function resetData(fastify: FastifyInstance, botId: string, parts: ResetPart[]): Promise<Record<ResetPart, number>> {
  const done: Record<ResetPart, number> = { submissions: 0, chats: 0, stats: 0 };
  const want = new Set(parts);
  await fastify.prisma.$transaction(async (tx) => {
    if (want.has('submissions')) {
      done.submissions = (await tx.submission.deleteMany({ where: { botId } })).count;
    }
    if (want.has('chats')) {
      await tx.message.deleteMany({ where: { botId } });
      // Waiting conversations (Wait blocks) belong to the people being removed
      await tx.scheduledJob.deleteMany({ where: { botId, botUserId: { not: null } } });
      // Their conversation state goes with them (Session cascades). Customers who paid or are members stay.
      done.chats = (await tx.botUser.deleteMany({ where: { botId, payments: { none: {} }, memberships: { none: {} } } })).count;
    }
    if (want.has('stats')) {
      done.stats = (await tx.blockStat.deleteMany({ where: { botId } })).count;
    }
  });
  return done;
}
