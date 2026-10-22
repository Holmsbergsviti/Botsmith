import type { FastifyInstance } from 'fastify';
import { Prisma } from '@hob/db';
import { bookingRecord, bookingSlots, busyFrom, isBookingRecord, isUpcoming, type BookingBlock, type MyBooking } from '@hob/flow';

// Bookings made from a Mini App's booking block. Each one is a row under Submissions (form = the block's
// formName) with its date, time and length, so the owner sees them with the rest of their data and the same
// rows tell us which times are taken.

type Db = FastifyInstance['prisma'];

/** What is already booked on a day, from the saved rows (`except` leaves one booking out: the one being moved) */
const takenOn = async (db: Pick<Db, 'submission'>, botId: string, block: BookingBlock, date: string, except?: string) => {
  const rows = await db.submission.findMany({
    where: { botId, formName: block.formName, data: { path: ['date'], equals: date }, ...(except ? { id: { not: except } } : null) },
    select: { data: true },
  });
  return busyFrom(rows.map((r) => r.data as { time?: unknown; minutes?: unknown }));
};

/** The start times still free for a service on a day */
export async function freeTimes(db: Db, botId: string, block: BookingBlock, service: number, date: string, nowMs = Date.now()) {
  return bookingSlots(block, service, date, await takenOn(db, botId, block, date), nowMs);
}

export interface Booking {
  botId: string;
  botUserId: string;
  service: number;
  date: string;
  time: string;
  name: string;
  phone: string;
}

/**
 * Save a booking if its time is still free. The check and the save happen in one serializable transaction, so two
 * people picking the same time at once cannot both get it: the second one is told it was just taken.
 */
export async function bookSlot(db: Db, block: BookingBlock, booking: Booking, nowMs = Date.now()): Promise<{ ok: true; data: Record<string, string> } | { ok: false }> {
  const data = bookingRecord(block, booking.service, booking.date, booking.time, booking.name, booking.phone);
  try {
    return await db.$transaction(
      async (tx) => {
        const free = bookingSlots(block, booking.service, booking.date, await takenOn(tx, booking.botId, block, booking.date), nowMs);
        if (!free.includes(booking.time)) return { ok: false as const };
        await tx.submission.create({ data: { botId: booking.botId, botUserId: booking.botUserId, formName: block.formName, data } });
        return { ok: true as const, data };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (err) {
    // Postgres gives up one of two overlapping serializable transactions
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') return { ok: false };
    throw err;
  }
}

// ---- A customer's own bookings: look at them, cancel one, move one ----

const asBooking = (id: string, data: Record<string, unknown>): MyBooking => ({
  id,
  service: String(data.service ?? ''),
  ...(data.price ? { price: String(data.price) } : null),
  date: String(data.date),
  time: String(data.time),
  minutes: Number(data.minutes),
});

/** The customer's bookings that have not started yet, soonest first */
export async function myBookings(db: Pick<Db, 'submission'>, botId: string, botUserId: string, block: BookingBlock, nowMs = Date.now()): Promise<MyBooking[]> {
  const rows = await db.submission.findMany({ where: { botId, botUserId, formName: block.formName }, select: { id: true, data: true } });
  return rows
    .flatMap((r) => (isBookingRecord(r.data as Record<string, unknown>) ? [asBooking(r.id, r.data as Record<string, unknown>)] : []))
    .filter((b) => isUpcoming(block, b.date, b.time, nowMs))
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
}

/** Cancel one of the customer's own upcoming bookings. Someone else's booking, or one already over, is left alone. */
export async function cancelMyBooking(db: Pick<Db, 'submission'>, botId: string, botUserId: string, block: BookingBlock, id: string, nowMs = Date.now()): Promise<MyBooking | null> {
  const mine = (await myBookings(db, botId, botUserId, block, nowMs)).find((b) => b.id === id);
  if (!mine) return null;
  const { count } = await db.submission.deleteMany({ where: { id, botId, botUserId } });
  return count > 0 ? mine : null;
}

/** The booking as a one-service block, so it is moved by its own length even if the owner has since changed the service list */
const asService = (block: BookingBlock, booking: MyBooking): BookingBlock => ({ ...block, services: [{ name: booking.service, minutes: booking.minutes }] });

/** The start times a customer's booking could move to on a day: the same length, with its own current time counted as free */
export async function moveTimes(db: Db, botId: string, botUserId: string, block: BookingBlock, id: string, date: string, nowMs = Date.now()): Promise<string[] | null> {
  const mine = (await myBookings(db, botId, botUserId, block, nowMs)).find((b) => b.id === id);
  if (!mine) return null;
  return bookingSlots(asService(block, mine), 0, date, await takenOn(db, botId, block, date, id), nowMs);
}

/**
 * Move one of the customer's own upcoming bookings to another free time. The check and the change happen in one
 * serializable transaction, like a new booking, so a time cannot be given to two people.
 */
export async function moveMyBooking(
  db: Db,
  botId: string,
  botUserId: string,
  block: BookingBlock,
  id: string,
  to: { date: string; time: string },
  nowMs = Date.now(),
): Promise<{ ok: true; from: MyBooking; to: MyBooking } | { ok: false; reason: 'gone' | 'taken' }> {
  try {
    return await db.$transaction(
      async (tx) => {
        const row = await tx.submission.findFirst({ where: { id, botId, botUserId, formName: block.formName }, select: { data: true } });
        const data = row?.data as Record<string, unknown> | undefined;
        if (!data || !isBookingRecord(data)) return { ok: false as const, reason: 'gone' as const };
        const from = asBooking(id, data);
        if (!isUpcoming(block, from.date, from.time, nowMs)) return { ok: false as const, reason: 'gone' as const };
        const free = bookingSlots(asService(block, from), 0, to.date, await takenOn(tx, botId, block, to.date, id), nowMs);
        if (!free.includes(to.time)) return { ok: false as const, reason: 'taken' as const };
        const moved = { ...data, date: to.date, time: to.time } as Prisma.InputJsonObject;
        await tx.submission.update({ where: { id }, data: { data: moved } });
        return { ok: true as const, from, to: asBooking(id, moved) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') return { ok: false, reason: 'taken' };
    throw err;
  }
}
