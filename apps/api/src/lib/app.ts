import type { FastifyInstance } from 'fastify';
import { allBlocks, appSchema, type AppStats, type MiniApp } from '@hob/flow';

/** Public address of a bot's Mini App page (served by the dashboard). */
export function miniAppUrl(botId: string): string | null {
  const base = process.env.WEB_URL ?? process.env.API_URL;
  return base ? `${base.replace(/\/$/, '')}/app/${botId}` : null;
}

export async function loadPublishedApp(fastify: FastifyInstance, botId: string): Promise<MiniApp | null> {
  const row = await fastify.prisma.miniAppPage.findUnique({ where: { botId }, select: { published: true } });
  if (!row?.published) return null;
  const parsed = appSchema.safeParse(row.published);
  if (!parsed.success) {
    fastify.log.error({ botId, issues: parsed.error.issues }, 'Published Mini App is invalid');
    return null;
  }
  return parsed.data;
}

const APP_PAYMENT = { startsWith: 'app:' };

/** Live numbers for progress and leaderboard blocks. */
export async function appStats(fastify: FastifyInstance, botId: string, app: MiniApp): Promise<AppStats> {
  const progress: Record<string, number> = {};
  let starsTotal: number | undefined;

  for (const block of allBlocks(app)) {
    if (block.type !== 'progress') continue;
    if (block.source === 'stars') {
      starsTotal ??=
        (
          await fastify.prisma.payment.aggregate({
            where: { botId, nodeId: APP_PAYMENT },
            _sum: { amount: true },
          })
        )._sum.amount ?? 0;
      progress[block.id] = starsTotal;
    } else {
      progress[block.id] = await fastify.prisma.submission.count({
        where: { botId, ...(block.formName ? { formName: block.formName } : {}) },
      });
    }
  }

  const limit = Math.max(0, ...allBlocks(app).map((b) => (b.type === 'leaderboard' ? b.limit : 0)));
  let leaderboard: AppStats['leaderboard'] = [];
  if (limit) {
    const top = await fastify.prisma.payment.groupBy({
      by: ['botUserId'],
      where: { botId, nodeId: APP_PAYMENT, botUserId: { not: null } },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });
    const users = await fastify.prisma.botUser.findMany({
      where: { id: { in: top.map((t) => t.botUserId!) } },
      select: { id: true, firstName: true, lastName: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    leaderboard = top.map((t) => {
      const u = byId.get(t.botUserId!);
      // First name and last initial only: this list is visible to everyone who opens the app
      const name = [u?.firstName, u?.lastName ? `${u.lastName[0]}.` : ''].filter(Boolean).join(' ') || 'Someone';
      return { name, stars: t._sum.amount ?? 0 };
    });
  }

  return { progress, leaderboard };
}
