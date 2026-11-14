import { Prisma } from '@hob/db';
import type { Session } from '@hob/flow';

// Two taps of the same person can arrive at the same moment (a double tap, two buttons pressed quickly),
// and Telegram sends each as its own request. Each used to read the saved session, work out the next step
// and write it back, so the slower one wrote over the other: a potion drunk twice took one potion, a
// point scored twice counted once. Now each step is claimed before it happens: the session is written back
// only if nobody changed it since it was read, and otherwise read again and worked out again.

/** The calls this needs, so it can be tested without a database */
export interface SessionTable {
  findUnique(args: { where: { botUserId: string } }): Promise<{ nodeId: string | null; vars: Prisma.JsonValue; updatedAt: Date } | null>;
  create(args: { data: { botId: string; botUserId: string; nodeId: string | null; vars: Prisma.InputJsonObject; updatedAt: Date } }): Promise<unknown>;
  updateMany(args: { where: { botUserId: string; updatedAt?: Date }; data: { nodeId: string | null; vars: Prisma.InputJsonObject; updatedAt: Date } }): Promise<{ count: number }>;
}

const TRIES = 5;

/** A stamp no other write has: the time, nudged past the one it replaces */
const stampAfter = (previous?: Date) => new Date(Math.max(Date.now(), (previous?.getTime() ?? 0) + 1));

const isUniqueClash = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/**
 * Works out the next step from the saved session and saves its result, as one claim: `next` gets the session
 * as saved and returns the session to save, or null to save nothing. When another request saved first,
 * `next` runs again on what it saved. Returns what `next` returned and the stamp of the saved row, for
 * `saveClaimed`.
 */
export async function claimStep<T extends { session: Session }>(
  table: SessionTable,
  ids: { botId: string; botUserId: string },
  next: (saved: { nodeId: string | null; vars: Record<string, string> } | null) => T | null,
): Promise<{ result: T; stamp: Date } | null> {
  for (let i = 0; ; i++) {
    const row = await table.findUnique({ where: { botUserId: ids.botUserId } });
    const result = next(row ? { nodeId: row.nodeId, vars: row.vars as Record<string, string> } : null);
    if (!result) return null;
    const stamp = stampAfter(row?.updatedAt);
    const data = { nodeId: result.session.nodeId, vars: result.session.vars as Prisma.InputJsonObject, updatedAt: stamp };
    if (!row) {
      try {
        await table.create({ data: { botId: ids.botId, botUserId: ids.botUserId, ...data } });
        return { result, stamp };
      } catch (err) {
        if (isUniqueClash(err) && i < TRIES) continue;
        throw err;
      }
    }
    // Still clashing after several tries (a burst of taps): write anyway rather than drop the tap
    const last = i >= TRIES;
    const { count } = await table.updateMany({ where: { botUserId: ids.botUserId, ...(last ? null : { updatedAt: row.updatedAt }) }, data });
    if (count === 1 || last) return { result, stamp };
  }
}

/**
 * Saves what changed after a claimed step (a tag, an API answer), unless another request has moved the
 * person on since: its step started from the claimed one, so it already knows more than this one.
 */
export async function saveClaimed(table: SessionTable, botUserId: string, stamp: Date, session: Session): Promise<Date | null> {
  const next = stampAfter(stamp);
  const { count } = await table.updateMany({
    where: { botUserId, updatedAt: stamp },
    data: { nodeId: session.nodeId, vars: session.vars as Prisma.InputJsonObject, updatedAt: next },
  });
  return count === 1 ? next : null;
}
