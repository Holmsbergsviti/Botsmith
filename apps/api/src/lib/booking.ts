import type { FastifyInstance } from 'fastify';
import { Prisma } from '@hob/db';
import { bookingRecord, bookingSlots, busyFrom, type BookingBlock } from '@hob/flow';

// Bookings made from a Mini App's booking block. Each one is a row under Submissions (form = the block's
// formName) with its date, time and length, so the owner sees them with the rest of their data and the same
// rows tell us which times are taken.

type Db = FastifyInstance['prisma'];

/** What is already booked on a day, from the saved rows */
const takenOn = async (db: Pick<Db, 'submission'>, botId: string, block: BookingBlock, date: string) => {
  const rows = await db.submission.findMany({
    where: { botId, formName: block.formName, data: { path: ['date'], equals: date } },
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
