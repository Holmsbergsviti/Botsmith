import { FastifyPluginAsync } from 'fastify';
import { Prisma } from '@hob/db';
import { accessibleBot } from '../lib/access.js';

// Daily numbers for the Analytics page. Mounted under /api/bots/:id. Days are UTC.

type DayRow = { day: Date; n: bigint | number | null };

const analyticsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/analytics', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const bot = await fastify.prisma.bot.findFirst({ where: accessibleBot(id, request.user.userId) });
    if (!bot) return reply.status(404).send({ error: 'Bot not found' });

    const requested = Number((request.query as { days?: string }).days ?? 30);
    const days = [7, 30, 90].includes(requested) ? requested : 30;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const start = new Date(today.getTime() - (days - 1) * 86_400_000);

    const dayKeys = Array.from({ length: days }, (_, i) => new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
    const series = (rows: DayRow[]) => {
      const byDay = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), Number(r.n ?? 0)]));
      return dayKeys.map((d) => byDay.get(d) ?? 0);
    };
    const perDay = (query: Prisma.Sql) => fastify.prisma.$queryRaw<DayRow[]>(query).then(series);

    const [newPeople, activePeople, messagesIn, messagesOut, stars, blocks, totalPeople] = await Promise.all([
      perDay(Prisma.sql`SELECT date_trunc('day', "firstSeenAt")::date AS day, count(*) AS n FROM "BotUser"
        WHERE "botId" = ${bot.id} AND "firstSeenAt" >= ${start} GROUP BY 1`),
      perDay(Prisma.sql`SELECT date_trunc('day', "createdAt")::date AS day, count(DISTINCT "botUserId") AS n FROM "Message"
        WHERE "botId" = ${bot.id} AND direction = 'IN' AND "createdAt" >= ${start} GROUP BY 1`),
      perDay(Prisma.sql`SELECT date_trunc('day', "createdAt")::date AS day, count(*) AS n FROM "Message"
        WHERE "botId" = ${bot.id} AND direction = 'IN' AND "createdAt" >= ${start} GROUP BY 1`),
      perDay(Prisma.sql`SELECT date_trunc('day', "createdAt")::date AS day, count(*) AS n FROM "Message"
        WHERE "botId" = ${bot.id} AND direction = 'OUT' AND "createdAt" >= ${start} GROUP BY 1`),
      perDay(Prisma.sql`SELECT date_trunc('day', "createdAt")::date AS day, sum(amount) AS n FROM "Payment"
        WHERE "botId" = ${bot.id} AND currency = 'XTR' AND "createdAt" >= ${start} GROUP BY 1`),
      fastify.prisma.blockStat.groupBy({
        by: ['nodeId'],
        where: { botId: bot.id, day: { gte: start } },
        _sum: { visits: true },
        orderBy: { _sum: { visits: 'desc' } },
        take: 50,
      }),
      fastify.prisma.botUser.count({ where: { botId: bot.id } }),
    ]);

    return reply.send({
      days: dayKeys,
      totalPeople,
      series: { newPeople, activePeople, messagesIn, messagesOut, stars },
      blocks: blocks.map((b) => ({ nodeId: b.nodeId, visits: b._sum.visits ?? 0 })),
    });
  });
};

export default analyticsRoutes;
