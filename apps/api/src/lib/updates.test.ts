import { describe, expect, it } from 'vitest';
import { claimUpdate, pruneUpdates } from './updates';

// An in-memory stand-in for the ProcessedUpdate table
function fakeDb() {
  const rows = new Map<string, Date>();
  const db = {
    processedUpdate: {
      createMany: async ({ data }: { data: { source: string; updateId: bigint }[] }) => {
        let count = 0;
        for (const r of data) {
          const key = `${r.source}:${r.updateId}`;
          if (!rows.has(key)) {
            rows.set(key, new Date());
            count++;
          }
        }
        return { count };
      },
      deleteMany: async ({ where }: { where: { createdAt: { lt: Date } } }) => {
        let count = 0;
        for (const [key, at] of rows) if (at < where.createdAt.lt) rows.delete(key), count++;
        return { count };
      },
    },
  };
  return { db: db as never, rows };
}

describe('claimUpdate', () => {
  it('handles an update the first time and skips Telegram resending it', async () => {
    const { db } = fakeDb();
    expect(await claimUpdate(db, 'bot1', 1001)).toBe(true);
    expect(await claimUpdate(db, 'bot1', 1001)).toBe(false);
    expect(await claimUpdate(db, 'bot1', 1002)).toBe(true);
  });

  it('keeps update ids apart per bot, since each bot counts its own', async () => {
    const { db } = fakeDb();
    expect(await claimUpdate(db, 'bot1', 7)).toBe(true);
    expect(await claimUpdate(db, 'bot2', 7)).toBe(true);
    expect(await claimUpdate(db, 'builder', 7)).toBe(true);
  });

  it('handles updates without a usable id as before', async () => {
    const { db, rows } = fakeDb();
    expect(await claimUpdate(db, 'bot1', undefined)).toBe(true);
    expect(await claimUpdate(db, 'bot1', undefined)).toBe(true);
    expect(await claimUpdate(db, 'bot1', '5')).toBe(true);
    expect(rows.size).toBe(0);
  });
});

describe('pruneUpdates', () => {
  it('forgets updates older than a day', async () => {
    const { db, rows } = fakeDb();
    await claimUpdate(db, 'bot1', 1);
    rows.set('bot1:0', new Date(Date.now() - 25 * 60 * 60_000));
    await pruneUpdates(db);
    expect([...rows.keys()]).toEqual(['bot1:1']);
  });
});
