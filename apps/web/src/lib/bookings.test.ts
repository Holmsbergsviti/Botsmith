import { describe, expect, it } from 'vitest';
import type { Submission } from './api';
import { clockKey, dayLabel, splitBookings, timeRange, viewBookings, whoList } from './bookings';

const row = (id: string, data: Record<string, string>, botUser?: Submission['botUser']): Submission => ({ id, formName: 'Bookings', data, createdAt: '2026-10-01T00:00:00Z', botUser });
const booking = (id: string, date: string, time: string, name = 'Ana') => row(id, { service: 'Haircut', date, time, minutes: '45', name });
// Tuesday 20 Oct 2026, 11:00 on the viewer's clock
const now = new Date(2026, 9, 20, 11, 0);

describe('splitBookings', () => {
  it('keeps bookings apart from form answers', () => {
    const rows = [booking('a', '2026-10-21', '09:00'), row('b', { name: 'Ana', question: 'Hi' }), booking('c', '2026-10-22', '09:00')];
    const { bookings, others } = splitBookings(rows);
    expect(bookings.map((r) => r.id)).toEqual(['a', 'c']);
    expect(others.map((r) => r.id)).toEqual(['b']);
  });
});

describe('viewBookings', () => {
  const rows = [
    booking('late', '2026-10-25', '10:00'),
    booking('past-old', '2026-10-01', '09:00'),
    booking('soon', '2026-10-20', '15:00'),
    booking('past-new', '2026-10-20', '10:00'),
    booking('tomorrow', '2026-10-21', '09:00'),
  ];
  it('shows what is still to come, soonest first', () => {
    expect(viewBookings(rows, 'upcoming', now).map((r) => r.id)).toEqual(['soon', 'tomorrow', 'late']);
  });
  it('shows what has passed, latest first', () => {
    expect(viewBookings(rows, 'past', now).map((r) => r.id)).toEqual(['past-new', 'past-old']);
  });
  it('shows everything with the coming ones first', () => {
    expect(viewBookings(rows, 'all', now).map((r) => r.id)).toEqual(['soon', 'tomorrow', 'late', 'past-new', 'past-old']);
  });
  it('counts a booking that starts right now as still to come', () => {
    expect(viewBookings([booking('now', '2026-10-20', '11:00')], 'upcoming', now)).toHaveLength(1);
  });
});

describe('labels', () => {
  it('writes the time of a booking from start to end', () => {
    expect(timeRange({ time: '10:30', minutes: '45' })).toBe('10:30 – 11:15');
    expect(timeRange({ time: '23:30', minutes: '120' })).toBe('23:30 – 23:59');
  });
  it('writes the clock key the way times sort', () => {
    expect(clockKey(new Date(2026, 0, 5, 9, 7))).toBe('2026-01-05 09:07');
  });
  it("writes the day in the viewer's language", () => {
    expect(dayLabel('2026-10-20', 'en-US')).toMatch(/Tue/);
    expect(dayLabel('2026-10-20', 'en-US')).toMatch(/Oct/);
  });
  it('lists who is affected', () => {
    const more = (n: number) => `${n} more`;
    const people = ['Ana', 'Ivan', 'Mia', 'Luka', 'Sara'].map((name, i) => booking(String(i), '2026-10-21', '09:00', name));
    expect(whoList(people.slice(0, 1), more, 'and')).toBe('Ana');
    expect(whoList(people.slice(0, 2), more, 'and')).toBe('Ana and Ivan');
    expect(whoList(people.slice(0, 3), more, 'and')).toBe('Ana, Ivan and Mia');
    expect(whoList(people, more, 'and')).toBe('Ana, Ivan, Mia and 2 more');
  });
  it('falls back to the Telegram name when a booking has no name', () => {
    expect(whoList([row('x', { date: '2026-10-21', time: '09:00', minutes: '30' }, { firstName: 'Alex', telegramUserId: '1' })], (n) => `${n}`, 'and')).toBe('Alex');
  });
});
