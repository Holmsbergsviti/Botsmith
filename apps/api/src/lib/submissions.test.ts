import { describe, expect, it } from 'vitest';
import { cancelSubmissions, cancelText, removeSubmission } from './submissions.js';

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

// ---- cancelSubmissions: the rows, and who gets told ----

type Row = { id: string; botId: string; data: Record<string, string>; botUser: { telegramUserId: string } | null };
const booking = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  botId: 'bot',
  data: { service: 'Haircut', date: '2026-10-20', time: '10:30', minutes: '45', name: 'Ana' },
  botUser: { telegramUserId: `tg-${id}` },
  ...over,
});
const store = (rows: Row[]) =>
  ({
    submission: {
      findMany: async ({ where }: { where: { botId: string; id: { in: string[] } } }) => rows.filter((r) => r.botId === where.botId && where.id.in.includes(r.id)),
      deleteMany: async ({ where }: { where: { botId: string; id: { in: string[] } } }) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.botId === where.botId && where.id.in.includes(rows[i]!.id)) rows.splice(i, 1);
        return { count: before - rows.length };
      },
    },
  }) as never;
const sender = (unreachable: string[] = []) => {
  const sent: { to: string; text: string }[] = [];
  return { sent, send: async (to: string, text: string) => (sent.push({ to, text }), !unreachable.includes(to)) };
};

describe('cancelText', () => {
  it('says which booking, and passes on the owner\'s reason', () => {
    const text = cancelText('Joe Barber', { service: 'Haircut', date: '2026-10-20', time: '10:30' }, ' We are closed that day ');
    expect(text).toContain('Your booking at Joe Barber was cancelled.');
    expect(text).toContain('Haircut · 2026-10-20 · 10:30');
    expect(text).toContain('Message from Joe Barber:\nWe are closed that day');
    expect(text).toContain('book another time');
  });
  it('has no message section when there is nothing to say', () => {
    expect(cancelText('Joe', { service: 'Haircut', date: '2026-10-20', time: '10:30' })).not.toContain('Message from');
    expect(cancelText('Joe', { service: 'Haircut', date: '2026-10-20', time: '10:30' }, '   ')).not.toContain('Message from');
  });
});

describe('cancelSubmissions', () => {
  it('deletes the bookings and tells each customer, with the owner\'s message', async () => {
    const rows = [booking('a'), booking('b')];
    const { sent, send } = sender();
    expect(await cancelSubmissions(store(rows), 'bot', ['a', 'b'], { botName: 'Joe', message: 'Sick day', notify: true, send })).toEqual({ removed: 2, notified: 2, unreachable: 0 });
    expect(rows).toHaveLength(0);
    expect(sent.map((m) => m.to).sort()).toEqual(['tg-a', 'tg-b']);
    expect(sent.every((m) => m.text.includes('Sick day'))).toBe(true);
  });

  it('can delete without telling anyone', async () => {
    const rows = [booking('a')];
    const { sent, send } = sender();
    expect(await cancelSubmissions(store(rows), 'bot', ['a'], { botName: 'Joe', notify: false, send })).toEqual({ removed: 1, notified: 0, unreachable: 0 });
    expect(sent).toHaveLength(0);
  });

  it('counts customers who could not be reached, and still deletes the booking', async () => {
    const rows = [booking('a'), booking('b')];
    const { send } = sender(['tg-b']);
    expect(await cancelSubmissions(store(rows), 'bot', ['a', 'b'], { botName: 'Joe', notify: true, send })).toEqual({ removed: 2, notified: 1, unreachable: 1 });
    expect(rows).toHaveLength(0);
  });

  it('survives a message that throws', async () => {
    const rows = [booking('a')];
    const result = await cancelSubmissions(store(rows), 'bot', ['a'], { botName: 'Joe', notify: true, send: async () => { throw new Error('network'); } });
    expect(result).toEqual({ removed: 1, notified: 0, unreachable: 1 });
    expect(rows).toHaveLength(0);
  });

  it('does not message about form answers, nor a booking nobody made through Telegram', async () => {
    const rows = [booking('a', { data: { name: 'Ana', question: 'Hi' } }), booking('b', { botUser: null })];
    const { sent, send } = sender();
    expect(await cancelSubmissions(store(rows), 'bot', ['a', 'b'], { botName: 'Joe', notify: true, send })).toEqual({ removed: 2, notified: 0, unreachable: 0 });
    expect(sent).toHaveLength(0);
  });

  it('leaves the rows of other bots and rows that were not asked for', async () => {
    const rows = [booking('a'), booking('b', { botId: 'other' }), booking('c')];
    const { sent, send } = sender();
    expect(await cancelSubmissions(store(rows), 'bot', ['a', 'b'], { botName: 'Joe', notify: true, send })).toEqual({ removed: 1, notified: 1, unreachable: 0 });
    expect(rows.map((r) => r.id)).toEqual(['b', 'c']);
    expect(sent.map((m) => m.to)).toEqual(['tg-a']);
  });

  it('says so when there is nothing to delete', async () => {
    const { send } = sender();
    expect(await cancelSubmissions(store([]), 'bot', ['x'], { botName: 'Joe', notify: true, send })).toEqual({ removed: 0, notified: 0, unreachable: 0 });
  });

  it('works through more customers than fit in one batch', async () => {
    const rows = Array.from({ length: 25 }, (_, i) => booking(`r${i}`));
    const { sent, send } = sender();
    expect(await cancelSubmissions(store(rows), 'bot', rows.map((r) => r.id), { botName: 'Joe', notify: true, send })).toEqual({ removed: 25, notified: 25, unreachable: 0 });
    expect(sent).toHaveLength(25);
  });
});
