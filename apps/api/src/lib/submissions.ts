import type { FastifyInstance } from 'fastify';
import { isBookingRecord } from '@hob/flow';

type Db = Pick<FastifyInstance['prisma'], 'submission'>;

/**
 * Delete one saved form answer or booking of a bot. The bot id is part of the match, so nobody can delete a row
 * of another bot by guessing its id. Returns whether a row was deleted.
 */
export async function removeSubmission(db: Db, botId: string, submissionId: string): Promise<boolean> {
  const { count } = await db.submission.deleteMany({ where: { id: submissionId, botId } });
  return count > 0;
}

/** What the customer is told when their booking is cancelled: which booking, and why when the owner said */
export function cancelText(botName: string, data: Record<string, unknown>, message?: string): string {
  const what = [data.service, data.date, data.time].filter((v) => typeof v === 'string' && v).join(' · ');
  const why = message?.trim();
  return [
    `Your booking at ${botName} was cancelled.`,
    what && `\n${what}`,
    why && `\nMessage from ${botName}:\n${why}`,
    '\nYou can book another time in the app.',
  ]
    .filter(Boolean)
    .join('\n');
}

export interface CancelOptions {
  botName: string;
  /** What to tell the customers; left out, they get only the plain notice */
  message?: string;
  /** Tell the customers at all. Form answers (not bookings) are never messaged. */
  notify: boolean;
  /** Sends a text to a Telegram user and says whether it arrived (false when they blocked the bot, say) */
  send: (telegramUserId: string, text: string) => Promise<boolean>;
}

export interface CancelResult {
  removed: number;
  /** Customers who got the message */
  notified: number;
  /** Customers who could not be reached */
  unreachable: number;
}

const BATCH = 10;

/**
 * Delete rows of one bot (bookings or form answers) and, for bookings, tell the customers. Rows of other bots are
 * never touched. A message that cannot be delivered does not undo the deletion.
 */
export async function cancelSubmissions(db: Db, botId: string, ids: string[], options: CancelOptions): Promise<CancelResult> {
  const rows = await db.submission.findMany({
    where: { botId, id: { in: ids } },
    select: { id: true, data: true, botUser: { select: { telegramUserId: true } } },
  });
  if (!rows.length) return { removed: 0, notified: 0, unreachable: 0 };
  const { count } = await db.submission.deleteMany({ where: { botId, id: { in: rows.map((r) => r.id) } } });

  const toTell = options.notify
    ? rows.flatMap((r) => (isBookingRecord(r.data as Record<string, unknown>) && r.botUser ? [{ to: r.botUser.telegramUserId, text: cancelText(options.botName, r.data as Record<string, unknown>, options.message) }] : []))
    : [];
  let notified = 0;
  for (let i = 0; i < toTell.length; i += BATCH) {
    const sent = await Promise.all(toTell.slice(i, i + BATCH).map((m) => options.send(m.to, m.text).catch(() => false)));
    notified += sent.filter(Boolean).length;
  }
  return { removed: count, notified, unreachable: toTell.length - notified };
}
