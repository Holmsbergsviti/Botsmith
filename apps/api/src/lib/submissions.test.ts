import { describe, expect, it } from 'vitest';
import { removeSubmission } from './submissions.js';

/** The one database call it makes, kept in memory */
const fakeDb = (rows: { id: string; botId: string }[]) =>
  ({
    submission: {
      deleteMany: async ({ where }: { where: { id: string; botId: string } }) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.id === where.id && rows[i]!.botId === where.botId) rows.splice(i, 1);
        return { count: before - rows.length };
      },
    },
  }) as never;

describe('removeSubmission', () => {
  it('deletes the row and says so', async () => {
    const rows = [{ id: 'a', botId: 'bot' }, { id: 'b', botId: 'bot' }];
    expect(await removeSubmission(fakeDb(rows), 'bot', 'a')).toBe(true);
    expect(rows).toEqual([{ id: 'b', botId: 'bot' }]);
  });
  it("does not touch another bot's row, even with the right id", async () => {
    const rows = [{ id: 'a', botId: 'other' }];
    expect(await removeSubmission(fakeDb(rows), 'bot', 'a')).toBe(false);
    expect(rows).toHaveLength(1);
  });
  it('says so when there is nothing to delete', async () => {
    expect(await removeSubmission(fakeDb([]), 'bot', 'missing')).toBe(false);
  });
});
