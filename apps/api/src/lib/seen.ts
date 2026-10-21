import type { FastifyInstance } from 'fastify';

// "New" counts on a bot's Inbox and Submissions cards: what arrived since this person last
// opened that screen. Kept per person (shared bots show each member their own count).

export const SEEN_AREAS = ['inbox', 'submissions'] as const;
export type SeenArea = (typeof SEEN_AREAS)[number];

export interface NewCounts {
  /** Form answers, orders and payments since Submissions was last opened */
  submissions: number;
  /** People who wrote to the bot since Inbox was last opened */
  inbox: number;
}

export async function markSeen(fastify: FastifyInstance, userId: string, botId: string, area: SeenArea, at = new Date()): Promise<void> {
  await fastify.prisma.botSeen.upsert({
    where: { userId_botId_area: { userId, botId, area } },
    create: { userId, botId, area, seenAt: at },
    update: { seenAt: at },
  });
}

/**
 * New things per bot. The first time a person is counted for a bot, counting starts from now,
 * so a bot that already has history doesn't greet them with a pile of "new" items.
 */
export async function newCounts(fastify: FastifyInstance, userId: string, botIds: string[]): Promise<Map<string, NewCounts>> {
  const out = new Map<string, NewCounts>();
  if (!botIds.length) return out;
  const rows = await fastify.prisma.botSeen.findMany({ where: { userId, botId: { in: botIds } } });
  const seen = new Map(rows.map((r) => [`${r.botId}:${r.area}`, r.seenAt]));

  const now = new Date();
  const missing = botIds.flatMap((botId) => SEEN_AREAS.filter((area) => !seen.has(`${botId}:${area}`)).map((area) => ({ userId, botId, area, seenAt: now })));
  if (missing.length) {
    await fastify.prisma.botSeen.createMany({ data: missing, skipDuplicates: true });
    for (const m of missing) seen.set(`${m.botId}:${m.area}`, now);
  }

  await Promise.all(
    botIds.map(async (botId) => {
      const [submissions, writers] = await Promise.all([
        fastify.prisma.submission.count({ where: { botId, createdAt: { gt: seen.get(`${botId}:submissions`)! } } }),
        fastify.prisma.message.groupBy({
          by: ['botUserId'],
          where: { botId, direction: 'IN', botUserId: { not: null }, createdAt: { gt: seen.get(`${botId}:inbox`)! } },
          orderBy: { botUserId: 'asc' },
          take: 100,
        }),
      ]);
      out.set(botId, { submissions, inbox: writers.length });
    }),
  );
  return out;
}
