import { describe, expect, it } from 'vitest';
import { Prisma } from '@hob/db';
import type { BookingBlock } from '@hob/flow';
import { bookSlot, freeTimes } from './booking.js';

const block: BookingBlock = {
  id: 'b',
  type: 'booking',
  formName: 'Bookings',
  services: [
    { name: 'Haircut', minutes: 45 },
    { name: 'Beard', minutes: 15 },
  ],
  days: [1, 2, 3, 4, 5],
  opens: '09:00',
  closes: '12:00',
  stepMinutes: 30,
  daysAhead: 14,
  utcOffset: 0,
};
const monday = Date.UTC(2026, 9, 19, 6, 0);
const date = '2026-10-20'; // Tuesday

/** The few database calls the booking code makes, kept in memory */
function fakeDb(rows: { botId: string; formName: string; data: Record<string, string> }[] = [], failWith?: Error) {
  const store = {
    submission: {
      findMany: async ({ where }: { where: { botId: string; formName: string; data: { equals: string } } }) =>
        rows.filter((r) => r.botId === where.botId && r.formName === where.formName && r.data.date === where.data.equals).map((r) => ({ data: r.data })),
      create: async ({ data }: { data: { botId: string; formName: string; data: Record<string, string> } }) => {
        rows.push(data);
        return data;
      },
    },
  };
  return {
    rows,
    db: { ...store, $transaction: async (fn: (tx: typeof store) => Promise<unknown>) => (failWith ? Promise.reject(failWith) : fn(store)) } as never,
  };
}
const booking = (time: string, service = 0) => ({ botId: 'bot', botUserId: 'u', service, date, time, name: 'Ana', phone: '' });

describe('bookSlot', () => {
  it('saves a free time with what the owner needs to see', async () => {
    const { db, rows } = fakeDb();
    const result = await bookSlot(db, block, booking('09:30'), monday);
    expect(result).toEqual({ ok: true, data: { service: 'Haircut', date, time: '09:30', minutes: '45', name: 'Ana' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ botId: 'bot', formName: 'Bookings' });
  });

  it('refuses a time that is already taken, and a time that overlaps one', async () => {
    const { db, rows } = fakeDb();
    expect((await bookSlot(db, block, booking('09:30'), monday)).ok).toBe(true);
    expect((await bookSlot(db, block, booking('09:30'), monday)).ok).toBe(false);
    expect((await bookSlot(db, block, booking('10:00'), monday)).ok).toBe(false); // 09:30 to 10:15 is still busy
    expect((await bookSlot(db, block, booking('10:30'), monday)).ok).toBe(true);
    expect(rows).toHaveLength(2);
  });

  it('refuses times that were never offered: outside the hours, off the step, a closed day, in the past', async () => {
    const { db, rows } = fakeDb();
    expect((await bookSlot(db, block, booking('08:00'), monday)).ok).toBe(false);
    expect((await bookSlot(db, block, booking('09:10'), monday)).ok).toBe(false);
    expect((await bookSlot(db, block, { ...booking('09:30'), date: '2026-10-24' }, monday)).ok).toBe(false); // Saturday
    expect((await bookSlot(db, block, booking('09:30'), Date.UTC(2026, 9, 21))).ok).toBe(false); // that day is over
    expect(rows).toHaveLength(0);
  });

  it('keeps bookings of other apps and other forms apart', async () => {
    const { db } = fakeDb([{ botId: 'other', formName: 'Bookings', data: { date, time: '09:30', minutes: '45' } }, { botId: 'bot', formName: 'Signups', data: { date, time: '09:30', minutes: '45' } }]);
    expect((await bookSlot(db, block, booking('09:30'), monday)).ok).toBe(true);
  });

  it('tells the second of two simultaneous bookings that the time was just taken', async () => {
    const clash = new Prisma.PrismaClientKnownRequestError('write conflict', { code: 'P2034', clientVersion: 'test' });
    expect(await bookSlot(fakeDb([], clash).db, block, booking('09:30'), monday)).toEqual({ ok: false });
  });

  it('does not hide other database errors', async () => {
    await expect(bookSlot(fakeDb([], new Error('db down')).db, block, booking('09:30'), monday)).rejects.toThrow('db down');
  });
});

describe('freeTimes', () => {
  it('drops the booked times for that day only', async () => {
    const { db } = fakeDb([{ botId: 'bot', formName: 'Bookings', data: { date, time: '09:00', minutes: '45' } }]);
    expect(await freeTimes(db, 'bot', block, 0, date, monday)).toEqual(['10:00', '10:30', '11:00']);
    expect(await freeTimes(db, 'bot', block, 0, '2026-10-21', monday)).toContain('09:00');
  });
});
