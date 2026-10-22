import { describe, expect, it } from 'vitest';
import { appSchema, type MiniApp } from './app';
import { bookingDates, bookingRecord, bookingSlots, busyFrom, fromMinutes, isBookingRecord, toMinutes, type BookingBlock } from './booking';

const block: BookingBlock = {
  id: 'b',
  type: 'booking',
  formName: 'Bookings',
  services: [
    { name: 'Haircut', price: '20 €', minutes: 45 },
    { name: 'Beard', minutes: 15 },
  ],
  days: [1, 2, 3, 4, 5], // Monday to Friday
  opens: '09:00',
  closes: '12:00',
  stepMinutes: 30,
  daysAhead: 14,
  utcOffset: 120, // UTC+2
};
// Monday 2026-10-19, 06:00 UTC, which is 08:00 on the business's clock
const monday = Date.UTC(2026, 9, 19, 6, 0);

describe('times', () => {
  it('converts between "HH:MM" and minutes', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(fromMinutes(570)).toBe('09:30');
    expect(fromMinutes(0)).toBe('00:00');
  });
});

describe('bookingDates', () => {
  it('lists the open days from today, skipping the weekend', () => {
    const dates = bookingDates(block, monday);
    expect(dates[0]).toBe('2026-10-19');
    expect(dates).not.toContain('2026-10-24'); // Saturday
    expect(dates).not.toContain('2026-10-25'); // Sunday
    expect(dates).toContain('2026-10-26');
    expect(dates.length).toBe(10); // two weeks, five days each
  });
  it('uses the business clock for "today", not the server clock', () => {
    // 23:30 UTC on Sunday is already Monday 01:30 at UTC+2
    expect(bookingDates(block, Date.UTC(2026, 9, 18, 23, 30))[0]).toBe('2026-10-19');
    // and 23:30 UTC on Friday is already Saturday there, so the first bookable day is Monday
    expect(bookingDates(block, Date.UTC(2026, 9, 23, 23, 30))[0]).toBe('2026-10-26');
  });
});

describe('bookingSlots', () => {
  it('offers every step inside opening hours that fits the service', () => {
    // A 45 minute haircut must end by 12:00, so the last start is 11:00 (a 11:30 start would end at 12:15)
    expect(bookingSlots(block, 0, '2026-10-20', [], monday)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
    expect(bookingSlots(block, 1, '2026-10-20', [], monday)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']);
  });
  it("leaves out times that overlap a booking, using that booking's own length", () => {
    const busy = busyFrom([{ time: '09:30', minutes: '45' }]); // 09:30 to 10:15
    expect(bookingSlots(block, 0, '2026-10-20', busy, monday)).toEqual(['10:30', '11:00']);
    // A 15 minute beard at 09:00 ends exactly when the haircut starts, which is fine
    expect(bookingSlots(block, 1, '2026-10-20', busy, monday)).toContain('09:00');
    expect(bookingSlots(block, 1, '2026-10-20', busy, monday)).not.toContain('10:00');
  });
  it('hides times that have already passed today', () => {
    const tenOClock = Date.UTC(2026, 9, 19, 8, 0); // 10:00 on the business clock
    expect(bookingSlots(block, 0, '2026-10-19', [], tenOClock)).toEqual(['10:30', '11:00']);
    expect(bookingSlots(block, 0, '2026-10-19', [], Date.UTC(2026, 9, 19, 12, 0))).toEqual([]);
  });
  it('offers nothing on a closed day, outside the window, or for an unknown service', () => {
    expect(bookingSlots(block, 0, '2026-10-24', [], monday)).toEqual([]);
    expect(bookingSlots(block, 0, '2027-01-04', [], monday)).toEqual([]);
    expect(bookingSlots(block, 5, '2026-10-20', [], monday)).toEqual([]);
  });
});

describe('busyFrom and bookingRecord', () => {
  it('ignores rows that are not bookings', () => {
    expect(busyFrom([{ time: 'soon', minutes: '30' }, { time: '10:00' }, { time: '10:00', minutes: '30' }])).toEqual([{ start: 600, end: 630 }]);
  });
  it('writes the columns a booking has under Submissions', () => {
    expect(bookingRecord(block, 0, '2026-10-20', '09:30', 'Ana', '')).toEqual({ service: 'Haircut', price: '20 €', date: '2026-10-20', time: '09:30', minutes: '45', name: 'Ana' });
    expect(bookingRecord(block, 1, '2026-10-20', '09:30', 'Ana', '+381 1')).toEqual({ service: 'Beard', date: '2026-10-20', time: '09:30', minutes: '15', name: 'Ana', phone: '+381 1' });
  });
});

describe('isBookingRecord', () => {
  it('recognises what bookingRecord writes, and nothing else', () => {
    expect(isBookingRecord(bookingRecord(block, 0, '2026-10-20', '09:30', 'Ana', ''))).toBe(true);
    expect(isBookingRecord({ name: 'Ana', phone: '+381 1' })).toBe(false);
    expect(isBookingRecord({ date: '2026-10-20', time: 'soon', minutes: '30' })).toBe(false);
    expect(isBookingRecord({ date: '2026-10-20', time: '09:30' })).toBe(false);
  });
});

describe('the booking block in an app', () => {
  const app = (b: unknown): MiniApp => ({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [b as never] });
  it('is accepted, and keeps what it was given', () => {
    const parsed = appSchema.parse(app(block));
    expect(parsed.blocks[0]).toMatchObject({ type: 'booking', days: [1, 2, 3, 4, 5], utcOffset: 120 });
  });
  it('rejects hours that do not make sense', () => {
    expect(appSchema.safeParse(app({ ...block, opens: '12:00', closes: '09:00' })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, opens: '9:00' })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, opens: '09:00', closes: '09:30' })).success).toBe(false); // a 45 minute haircut cannot fit
    expect(appSchema.safeParse(app({ ...block, days: [1, 1] })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, days: [] })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, days: [7] })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, services: [] })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, services: [{ name: 'X', minutes: 2 }] })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, daysAhead: 0 })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, utcOffset: 900 })).success).toBe(false);
  });
});
