import { fromMinutes, isBookingRecord, toMinutes } from '@hob/flow';
import type { Submission } from './api';

// What the owner sees of bookings under Submissions: which rows are bookings, which are still to come, and
// how a booking reads ("Tue 20 Oct, 10:30 to 11:15").

export type BookingView = 'upcoming' | 'past' | 'all';

/** Bookings and everything else (form answers), each in the order they came */
export function splitBookings(rows: Submission[]): { bookings: Submission[]; others: Submission[] } {
  const bookings: Submission[] = [];
  const others: Submission[] = [];
  for (const row of rows) (isBookingRecord(row.data) ? bookings : others).push(row);
  return { bookings, others };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** "2026-10-20 10:30" for now, on the clock the viewer has (the owner is normally where the business is) */
export const clockKey = (now: Date) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
/** When the booking starts, as a string that sorts in time order */
export const startKey = (row: Pick<Submission, 'data'>) => `${row.data.date} ${row.data.time}`;

/** Which bookings to show, in the order that is useful: coming up soonest first, past ones latest first */
export function viewBookings(rows: Submission[], view: BookingView, now = new Date()): Submission[] {
  const nowKey = clockKey(now);
  const upcoming = rows.filter((r) => startKey(r) >= nowKey).sort((a, b) => startKey(a).localeCompare(startKey(b)));
  const past = rows.filter((r) => startKey(r) < nowKey).sort((a, b) => startKey(b).localeCompare(startKey(a)));
  return view === 'upcoming' ? upcoming : view === 'past' ? past : [...upcoming, ...past];
}

/** "10:30 – 11:15" */
export function timeRange(data: Record<string, string>): string {
  const start = toMinutes(data.time ?? '00:00');
  const end = Math.min(start + Number(data.minutes || 0), 24 * 60 - 1);
  return `${data.time} – ${fromMinutes(end)}`;
}

/** "Tue, 20 Oct" in the viewer's language */
export function dayLabel(date: string, locale: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** The names of the customers, for a line like "Ana, Ivan and 3 more" */
export function whoList(rows: Submission[], more: (n: number) => string, and: string, max = 3): string {
  const names = rows.map((r) => r.data.name?.trim() || r.botUser?.firstName || '—');
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}` : (names[0] ?? '');
  return `${names.slice(0, max).join(', ')} ${and} ${more(names.length - max)}`;
}
