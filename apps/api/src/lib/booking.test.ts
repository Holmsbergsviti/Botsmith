import { describe, expect, it } from 'vitest';
import { Prisma } from '@hob/db';
import type { BookingBlock } from '@hob/flow';
import { bookSlot, cancelMyBooking, freeTimes, moveMyBooking, moveTimes, myBookings } from './booking.js';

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

type Row = { id?: string; botId: string; botUserId?: string; formName: string; data: Record<string, string> };
type Where = { id?: string | { not: string }; botId: string; botUserId?: string; formName?: string; data?: { equals: string } };
const matches = (r: Row, w: Where) =>
  r.botId === w.botId &&
  (w.botUserId === undefined || r.botUserId === w.botUserId) &&
  (w.formName === undefined || r.formName === w.formName) &&
  (w.data === undefined || r.data.date === w.data.equals) &&
  (w.id === undefined || (typeof w.id === 'string' ? r.id === w.id : r.id !== w.id.not));

/** The few database calls the booking code makes, kept in memory */
function fakeDb(rows: Row[] = [], failWith?: Error) {
  const store = {
    submission: {
      findMany: async ({ where }: { where: Where }) => rows.filter((r) => matches(r, where)).map((r) => ({ id: r.id, data: r.data })),
      findFirst: async ({ where }: { where: Where }) => rows.filter((r) => matches(r, where)).map((r) => ({ id: r.id, data: r.data }))[0] ?? null,
      create: async ({ data }: { data: Row }) => {
        rows.push(data);
        return data;
      },
      update: async ({ where, data }: { where: { id: string }; data: { data: Record<string, string> } }) => {
        const row = rows.find((r) => r.id === where.id)!;
        row.data = data.data;
        return row;
      },
      deleteMany: async ({ where }: { where: Where }) => {
        const gone = rows.filter((r) => matches(r, where));
        for (const r of gone) rows.splice(rows.indexOf(r), 1);
        return { count: gone.length };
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

const mine = (id: string, time: string, extra: Partial<Row> = {}, day = date): Row => ({ id, botId: 'bot', botUserId: 'u', formName: 'Bookings', data: { service: 'Haircut', date: day, time, minutes: '45', name: 'Ana' }, ...extra });

describe('myBookings', () => {
  it('lists only the customer\'s own bookings of this block that are still ahead, soonest first', async () => {
    const { db } = fakeDb([
      mine('late', '11:00'),
      mine('early', '09:00'),
      mine('past', '09:00', {}, '2026-10-18'),
      mine('theirs', '10:00', { botUserId: 'x' }),
      mine('other form', '10:00', { formName: 'Signups' }),
      mine('other app', '10:00', { botId: 'other' }),
      { id: 'answer', botId: 'bot', botUserId: 'u', formName: 'Bookings', data: { name: 'Ana' } },
    ]);
    expect((await myBookings(db, 'bot', 'u', block, monday)).map((b) => b.id)).toEqual(['early', 'late']);
  });

  it('shows the service and price as the customer booked them', async () => {
    const { db } = fakeDb([mine('a', '09:00', { data: { service: 'Haircut', price: '$30', date, time: '09:00', minutes: '45', name: 'Ana' } })]);
    expect(await myBookings(db, 'bot', 'u', block, monday)).toEqual([{ id: 'a', service: 'Haircut', price: '$30', date, time: '09:00', minutes: 45 }]);
  });

  it('drops a booking once it has started', async () => {
    const { db } = fakeDb([mine('a', '09:00')]);
    expect(await myBookings(db, 'bot', 'u', block, Date.UTC(2026, 9, 20, 9, 0))).toHaveLength(0);
    expect(await myBookings(db, 'bot', 'u', block, Date.UTC(2026, 9, 20, 8, 59))).toHaveLength(1);
  });
});

describe('cancelMyBooking', () => {
  it('deletes the customer\'s own booking and says which one it was', async () => {
    const { db, rows } = fakeDb([mine('a', '09:00')]);
    expect(await cancelMyBooking(db, 'bot', 'u', block, 'a', monday)).toMatchObject({ id: 'a', service: 'Haircut', time: '09:00' });
    expect(rows).toHaveLength(0);
  });

  it('leaves someone else\'s booking, another app\'s booking and a finished one alone', async () => {
    const { db, rows } = fakeDb([mine('theirs', '09:00', { botUserId: 'x' }), mine('other app', '10:00', { botId: 'other' }), mine('past', '09:00', {}, '2026-10-18')]);
    for (const id of ['theirs', 'other app', 'past', 'missing']) expect(await cancelMyBooking(db, 'bot', 'u', block, id, monday)).toBeNull();
    expect(rows).toHaveLength(3);
  });

  it('gives the time back to other customers', async () => {
    const { db } = fakeDb([mine('a', '09:00')]);
    expect(await freeTimes(db, 'bot', block, 0, date, monday)).not.toContain('09:00');
    await cancelMyBooking(db, 'bot', 'u', block, 'a', monday);
    expect(await freeTimes(db, 'bot', block, 0, date, monday)).toContain('09:00');
  });
});

describe('moveTimes and moveMyBooking', () => {
  it('counts the booking\'s own time as free, but not other people\'s', async () => {
    const { db } = fakeDb([mine('a', '09:00'), mine('b', '10:30', { botUserId: 'x' })]);
    expect(await moveTimes(db, 'bot', 'u', block, 'a', date, monday)).toEqual(['09:00', '09:30']); // 10:30 to 11:15 is someone else's
  });

  it('refuses to list times for a booking that is not the customer\'s', async () => {
    const { db } = fakeDb([mine('a', '09:00', { botUserId: 'x' })]);
    expect(await moveTimes(db, 'bot', 'u', block, 'a', date, monday)).toBeNull();
  });

  it('moves the booking to another day and time, keeping everything else', async () => {
    const { db, rows } = fakeDb([mine('a', '09:00')]);
    const result = await moveMyBooking(db, 'bot', 'u', block, 'a', { date: '2026-10-21', time: '10:30' }, monday);
    expect(result).toMatchObject({ ok: true, from: { date, time: '09:00' }, to: { date: '2026-10-21', time: '10:30' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.data).toEqual({ service: 'Haircut', date: '2026-10-21', time: '10:30', minutes: '45', name: 'Ana' });
  });

  it('can shift a booking by less than its own length', async () => {
    const { db, rows } = fakeDb([mine('a', '09:00')]);
    expect((await moveMyBooking(db, 'bot', 'u', block, 'a', { date, time: '09:30' }, monday)).ok).toBe(true);
    expect(rows[0]!.data.time).toBe('09:30');
  });

  it('refuses a time that is taken, or never offered, and keeps the booking where it was', async () => {
    const { db, rows } = fakeDb([mine('a', '09:00'), mine('b', '10:30', { botUserId: 'x' })]);
    expect(await moveMyBooking(db, 'bot', 'u', block, 'a', { date, time: '10:30' }, monday)).toEqual({ ok: false, reason: 'taken' });
    expect(await moveMyBooking(db, 'bot', 'u', block, 'a', { date, time: '09:10' }, monday)).toEqual({ ok: false, reason: 'taken' });
    expect(await moveMyBooking(db, 'bot', 'u', block, 'a', { date: '2026-10-24', time: '09:30' }, monday)).toEqual({ ok: false, reason: 'taken' });
    expect(rows[0]!.data.time).toBe('09:00');
  });

  it('refuses someone else\'s booking and one that already started', async () => {
    const { db } = fakeDb([mine('theirs', '09:00', { botUserId: 'x' }), mine('past', '09:00')]);
    expect(await moveMyBooking(db, 'bot', 'u', block, 'theirs', { date, time: '10:00' }, monday)).toEqual({ ok: false, reason: 'gone' });
    expect(await moveMyBooking(db, 'bot', 'u', block, 'past', { date, time: '10:00' }, Date.UTC(2026, 9, 20, 9, 30))).toEqual({ ok: false, reason: 'gone' });
  });

  it('keeps the booking\'s own length when the owner has since changed the services', async () => {
    const { db } = fakeDb([mine('a', '09:00')]);
    const changed: BookingBlock = { ...block, services: [{ name: 'Beard', minutes: 15 }] };
    expect(await moveTimes(db, 'bot', 'u', changed, 'a', date, monday)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
    const taken = fakeDb([mine('a', '09:00'), mine('b', '10:30', { botUserId: 'x' })]);
    // 45 minutes from 10:00 would run into 10:30, even though a 15 minute service would fit
    expect((await moveMyBooking(taken.db, 'bot', 'u', changed, 'a', { date, time: '10:00' }, monday)).ok).toBe(false);
  });

  it('tells the second of two customers moving to the same time that it was just taken', async () => {
    const clash = new Prisma.PrismaClientKnownRequestError('write conflict', { code: 'P2034', clientVersion: 'test' });
    expect(await moveMyBooking(fakeDb([mine('a', '09:00')], clash).db, 'bot', 'u', block, 'a', { date, time: '10:00' }, monday)).toEqual({ ok: false, reason: 'taken' });
  });
});
