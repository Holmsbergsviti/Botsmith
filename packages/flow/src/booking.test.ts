import { describe, expect, it } from 'vitest';
import { appSchema, type AppBlock, type MiniApp } from './app';
import {
  ALL_PRODUCTS,
  DEFAULT_SERVICE_MINUTES,
  bookingDates,
  bookingFrom,
  bookingRecord,
  bookingSlots,
  busyFrom,
  fromMinutes,
  isBookingRecord,
  isServiceSource,
  isUpcoming,
  productService,
  minutesIn,
  resolveBooking,
  servicesFrom,
  toMinutes,
  withoutDuration,
  type BookingBlock,
  type ServiceSource,
} from './booking';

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

describe('isUpcoming', () => {
  const noon = Date.UTC(2026, 9, 20, 12, 0);
  const utc = { ...block, utcOffset: 0 };
  it('is true until the booking starts', () => {
    expect(isUpcoming(utc, '2026-10-20', '12:30', noon)).toBe(true);
    expect(isUpcoming(utc, '2026-10-21', '08:00', noon)).toBe(true);
    expect(isUpcoming(utc, '2026-10-20', '12:00', noon)).toBe(false);
    expect(isUpcoming(utc, '2026-10-20', '09:00', noon)).toBe(false);
    expect(isUpcoming(utc, '2026-10-19', '18:00', noon)).toBe(false);
  });

  it('reads the clock where the business is, not in UTC', () => {
    // 12:00 UTC is 14:00 at UTC+2
    expect(isUpcoming(block, '2026-10-20', '13:30', noon)).toBe(false);
    expect(isUpcoming(block, '2026-10-20', '14:30', noon)).toBe(true);
  });
});

describe('the booking block in an app', () => {
  const app = (b: unknown): MiniApp => ({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [b as never] });
  it('is accepted, and keeps what it was given', () => {
    const parsed = appSchema.parse(app(block));
    expect(parsed.blocks[0]).toMatchObject({ type: 'booking', days: [1, 2, 3, 4, 5], utcOffset: 120 });
  });
  it('keeps the button after booking, and wants a link for it', () => {
    const afterLink = { label: 'Leave a comment', action: 'link', url: 'https://example.com/review' };
    expect(appSchema.parse(app({ ...block, afterLink })).blocks[0]).toMatchObject({ afterLink });
    expect(appSchema.safeParse(app({ ...block, afterLink: { label: 'Leave a comment', action: 'link' } })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, afterLink: { label: 'Back', action: 'page' } })).success).toBe(true);
    expect(appSchema.safeParse(app({ ...block, afterLink: { label: '', action: 'link', url: 'https://example.com' } })).success).toBe(false);
    expect(appSchema.safeParse(app({ ...block, afterLink: { label: 'Close', action: 'close' } })).success).toBe(false);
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

// ---- Services taken from another block ----
describe('minutesIn and withoutDuration', () => {
  it('reads how long something takes', () => {
    expect(minutesIn('45 min')).toBe(45);
    expect(minutesIn('20 € · 45 min')).toBe(45);
    expect(minutesIn('1h')).toBe(60);
    expect(minutesIn('1 h 30 min')).toBe(90);
    expect(minutesIn('1.5 hours')).toBe(90);
    expect(minutesIn('2 hrs')).toBe(120);
    expect(minutesIn('45 мин')).toBe(45);
    expect(minutesIn('1 час 15 мин')).toBe(75);
  });
  it('rounds to five minutes and keeps within what a booking can be', () => {
    expect(minutesIn('47 min')).toBe(45);
    expect(minutesIn('1 min')).toBe(5);
    expect(minutesIn('12 hours')).toBe(480);
  });
  it('finds nothing in text that is not a length, and takes a lone number only when asked', () => {
    expect(minutesIn('Haircut')).toBeUndefined();
    expect(minutesIn('20 €')).toBeUndefined();
    expect(minutesIn('3 months')).toBeUndefined();
    expect(minutesIn('45')).toBeUndefined();
    expect(minutesIn('45', true)).toBe(45);
    expect(minutesIn('forty', true)).toBeUndefined();
  });
  it('leaves the price when the length is taken out', () => {
    expect(withoutDuration('20 € · 45 min')).toBe('20 €');
    expect(withoutDuration('45 min - 20 €')).toBe('20 €');
    expect(withoutDuration('20 €')).toBe('20 €');
    expect(withoutDuration('1 h 30 min')).toBe('');
  });
});

describe('servicesFrom', () => {
  const prices: ServiceSource = {
    id: 'p',
    type: 'rows',
    title: 'Prices',
    rows: [
      { label: 'Haircut', value: '20 € · 45 min' },
      { label: 'Beard', value: '10 €' },
      { label: 'Colour 2 h', value: '60 €' },
    ],
  };
  it('turns price list rows into services: name, price and length', () => {
    expect(servicesFrom(prices)).toEqual([
      { name: 'Haircut', price: '20 €', minutes: 45 },
      { name: 'Beard', price: '10 €', minutes: DEFAULT_SERVICE_MINUTES },
      { name: 'Colour 2 h', price: '60 €', minutes: 120 },
    ]);
    expect(servicesFrom(prices, 20)[1]!.minutes).toBe(20);
  });

  const features: ServiceSource = {
    id: 'f',
    type: 'list',
    fields: [
      { key: 'f1', label: 'Price' },
      { key: 'f2', label: 'Duration' },
      { key: 'f3', label: 'Specification' },
    ],
    items: [
      { title: 'Haircut', text: 'Wash and style', values: { f1: '20 €', f2: '45 min', f3: 'Scissors' } },
      { title: 'Fade', values: { f1: '25 €', f2: '60' } },
      { title: 'Shave', text: 'Hot towel, 30 min' },
    ],
  };
  it('reads a feature list by the labels of its fields', () => {
    expect(servicesFrom(features)).toEqual([
      { name: 'Haircut', price: '20 €', minutes: 45 },
      { name: 'Fade', price: '25 €', minutes: 60 },
      { name: 'Shave', minutes: 30 },
    ]);
  });
  it('also finds fields labelled in Russian', () => {
    const ru: ServiceSource = { id: 'r', type: 'list', fields: [{ key: 'f1', label: 'Цена' }, { key: 'f2', label: 'Длительность' }], items: [{ title: 'Стрижка', values: { f1: '1500 ₽', f2: '1 час' } }] };
    expect(servicesFrom(ru)).toEqual([{ name: 'Стрижка', price: '1500 ₽', minutes: 60 }]);
  });
  it('knows which blocks can be a source', () => {
    expect(isServiceSource(prices)).toBe(true);
    expect(isServiceSource(features)).toBe(true);
    expect(isServiceSource({ id: 't', type: 'text', text: 'Hi' })).toBe(false);
  });
});

describe('resolveBooking', () => {
  const prices: AppBlock = { id: 'p', type: 'rows', rows: [{ label: 'Haircut', value: '20 € · 45 min' }, { label: 'Beard', value: '10 € · 15 min' }] };
  const linked = { ...block, servicesFrom: 'p' };

  it('takes the services from the linked block, and follows it when it changes', () => {
    expect(resolveBooking(linked, [prices]).services).toEqual([
      { name: 'Haircut', price: '20 €', minutes: 45 },
      { name: 'Beard', price: '10 €', minutes: 15 },
    ]);
    const edited = { ...prices, rows: [{ label: 'Haircut', value: '25 € · 50 min' }] } as AppBlock;
    expect(resolveBooking(linked, [edited]).services).toEqual([{ name: 'Haircut', price: '25 €', minutes: 50 }]);
  });
  it('keeps the rest of the block, and its own list when it is not linked', () => {
    expect(resolveBooking(linked, [prices])).toMatchObject({ id: 'b', opens: '09:00', formName: 'Bookings' });
    expect(resolveBooking(block, [prices])).toBe(block);
  });
  it('uses its own services when the source is gone, is not a list, or has no entries', () => {
    expect(resolveBooking(linked, [])).toBe(linked);
    expect(resolveBooking(linked, [{ id: 'p', type: 'text', text: 'Hi' }])).toBe(linked);
  });
  it('uses the length given for entries that do not say one', () => {
    const plain: AppBlock = { id: 'p', type: 'rows', rows: [{ label: 'Haircut', value: '20 €' }] };
    expect(resolveBooking({ ...linked, defaultMinutes: 40 }, [plain]).services[0]!.minutes).toBe(40);
  });
  it("reads a row's length from its own Duration field", () => {
    const withDuration: AppBlock = {
      id: 'p',
      type: 'rows',
      fields: [{ key: 'f1', label: 'Description' }, { key: 'f2', label: 'Duration' }],
      rows: [
        { label: 'Haircut', value: '20 €', values: { f1: 'Wash and cut', f2: '50 min' } },
        { label: 'Beard', value: '10 €', values: { f1: 'Shape and trim' } },
      ],
    };
    expect(resolveBooking({ ...linked, defaultMinutes: 40 }, [withDuration]).services).toEqual([
      { name: 'Haircut', price: '20 €', minutes: 50 },
      { name: 'Beard', price: '10 €', minutes: 40 },
    ]);
  });
  it('takes at most twelve services', () => {
    const many: AppBlock = { id: 'p', type: 'rows', rows: Array.from({ length: 20 }, (_, i) => ({ label: `S${i}`, value: '5 €' })) };
    expect(resolveBooking(linked, [many]).services).toHaveLength(12);
  });
  it('makes free times from the linked services', () => {
    const resolved = resolveBooking(linked, [prices]);
    // A 45 minute haircut and a 15 minute beard, from the price list
    expect(bookingSlots(resolved, 0, '2026-10-20', [], monday)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
    expect(bookingSlots(resolved, 1, '2026-10-20', [], monday)).toContain('11:30');
  });
});

describe('products as services', () => {
  const oil = { id: 'o', type: 'product', title: 'Hair oil', price: 250, description: 'Treatment, 1 h 30 min' } as AppBlock;
  const gel = { id: 'g', type: 'product', title: 'Gel', price: 100 } as AppBlock;
  const text: AppBlock = { id: 't', type: 'text', text: 'Hi' };

  it('makes a service from a product: its title, its price in Stars, and a length read from its text', () => {
    expect(productService(oil as never)).toEqual({ name: 'Hair oil', price: '250 ⭐', minutes: 90 });
    expect(productService(gel as never, 20)).toEqual({ name: 'Gel', price: '100 ⭐', minutes: 20 });
    expect(productService(gel as never).minutes).toBe(30);
  });

  it('offers one product, or every product of the app, as the services', () => {
    expect(resolveBooking({ ...block, servicesFrom: 'g' }, [oil, gel, text]).services).toEqual([{ name: 'Gel', price: '100 ⭐', minutes: 30 }]);
    expect(resolveBooking({ ...block, servicesFrom: ALL_PRODUCTS }, [text, oil, gel]).services.map((s) => s.name)).toEqual(['Hair oil', 'Gel']);
  });

  it('follows a product when its price or text changes', () => {
    const dearer = { ...gel, price: 120, description: '45 min' } as AppBlock;
    expect(resolveBooking({ ...block, servicesFrom: 'g' }, [dearer]).services).toEqual([{ name: 'Gel', price: '120 ⭐', minutes: 45 }]);
  });

  it('keeps its own list when the product is gone, or the app sells nothing', () => {
    const linked = { ...block, servicesFrom: 'g' };
    expect(resolveBooking(linked, [text])).toBe(linked);
    const all = { ...block, servicesFrom: ALL_PRODUCTS };
    expect(resolveBooking(all, [text])).toBe(all);
  });

  it('makes free times from a product\'s own length', () => {
    const resolved = resolveBooking({ ...block, servicesFrom: 'o' }, [oil]);
    // 90 minutes from 09:00 to 12:00 leaves the starts up to 10:30
    expect(bookingSlots(resolved, 0, '2026-10-20', [], monday)).toEqual(['09:00', '09:30', '10:00', '10:30']);
  });

  it('takes at most twelve products', () => {
    const many = Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, type: 'product', title: `P${i}`, price: 5 }) as AppBlock);
    expect(resolveBooking({ ...block, servicesFrom: ALL_PRODUCTS }, many).services).toHaveLength(12);
  });
});

describe('bookingFrom', () => {
  const prices: ServiceSource = { id: 'p', type: 'rows', rows: [{ label: 'Haircut', value: '20 € · 45 min' }] };
  const texts = { title: 'Book a visit', formName: 'Bookings', button: 'Book', success: 'Booked!' };
  it('makes a valid booking block linked to the source, with its entries as the fallback list', () => {
    const made = bookingFrom(prices, 'new', texts, 120);
    expect(made).toMatchObject({ type: 'booking', servicesFrom: 'p', utcOffset: 120, services: [{ name: 'Haircut', price: '20 €', minutes: 45 }] });
    expect(appSchema.safeParse({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [prices as AppBlock, made] }).success).toBe(true);
  });
  it('still makes a valid block from a source with nothing in it', () => {
    const empty = { id: 'p', type: 'list', items: [] } as unknown as ServiceSource;
    expect(appSchema.safeParse({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [bookingFrom(empty, 'new', texts, 0)] }).success).toBe(true);
  });
});
