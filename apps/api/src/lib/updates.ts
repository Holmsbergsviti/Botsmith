import type { FastifyInstance } from 'fastify';

// Telegram resends an update when the webhook answers slowly or the function times out
// (an AI answer near the 10-second limit, say). Each update is claimed once, so a resend
// isn't answered a second time: no double messages, tags or form submissions.

const KEEP_MS = 24 * 60 * 60_000;

type Db = Pick<FastifyInstance['prisma'], 'processedUpdate'>;

/** True the first time this update arrives from this source (a bot id, or "builder"); false for a resend. */
export async function claimUpdate(db: Db, source: string, updateId: unknown): Promise<boolean> {
  // Without a usable id there's nothing to compare, so the update is handled as before
  if (typeof updateId !== 'number' || !Number.isSafeInteger(updateId)) return true;
  const { count } = await db.processedUpdate.createMany({
    data: [{ source, updateId: BigInt(updateId) }],
    skipDuplicates: true,
  });
  return count === 1;
}

/** Scheduler: forgets updates older than a day (Telegram stops resending long before that). */
export async function pruneUpdates(db: Db, now = Date.now()): Promise<void> {
  await db.processedUpdate.deleteMany({ where: { createdAt: { lt: new Date(now - KEEP_MS) } } });
}
