import type { AppBlock } from './app';

// The booking block's maths, shared by the Mini App (to show free times) and the server (to refuse a time that is taken).
// Dates are "YYYY-MM-DD" and times "HH:MM", both on the business's own clock: the block's `utcOffset` says how far
// that clock is from UTC, so a booking means the same moment for the owner and for every visitor.

export type BookingBlock = Extract<AppBlock, { type: 'booking' }>;
/** A stretch of the day that is already booked, in minutes since midnight */
export interface Busy {
  start: number;
  end: number;
}

export const DEFAULT_BOOKING_STEP = 30;
const DAY_MS = 86_400_000;

export const toMinutes = (time: string): number => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The business's clock right now, as a Date whose UTC fields read like the wall clock */
const wallClock = (nowMs: number, utcOffset: number) => new Date(nowMs + utcOffset * 60_000);
const dateKey = (d: Date) => d.toISOString().slice(0, 10);

/** The days people can book: from today for `daysAhead` days, on the days the business is open */
export function bookingDates(block: BookingBlock, nowMs: number): string[] {
  const today = wallClock(nowMs, block.utcOffset);
  today.setUTCHours(0, 0, 0, 0);
  const dates: string[] = [];
  for (let i = 0; i < block.daysAhead; i++) {
    const day = new Date(today.getTime() + i * DAY_MS);
    if (block.days.includes(day.getUTCDay())) dates.push(dateKey(day));
  }
  return dates;
}

/** The start times that are free for a service on a day: inside opening hours, not in the past, not overlapping a booking */
export function bookingSlots(block: BookingBlock, serviceIndex: number, date: string, busy: Busy[], nowMs: number): string[] {
  const service = block.services[serviceIndex];
  if (!service || !bookingDates(block, nowMs).includes(date)) return [];
  const clock = wallClock(nowMs, block.utcOffset);
  const nowMinutes = dateKey(clock) === date ? clock.getUTCHours() * 60 + clock.getUTCMinutes() : -1;
  const opens = toMinutes(block.opens);
  const closes = toMinutes(block.closes);
  const step = block.stepMinutes ?? DEFAULT_BOOKING_STEP;
  const times: string[] = [];
  for (let start = opens; start + service.minutes <= closes; start += step) {
    const end = start + service.minutes;
    if (start <= nowMinutes) continue;
    if (busy.some((b) => start < b.end && b.start < end)) continue;
    times.push(fromMinutes(start));
  }
  return times;
}

/** A booking as the customer who made it sees it */
export interface MyBooking {
  id: string;
  service: string;
  price?: string;
  date: string;
  time: string;
  minutes: number;
}

/** Whether a booking on `date` at `time` (the business's clock) has not started yet: only those can still be cancelled or moved */
export function isUpcoming(block: BookingBlock, date: string, time: string, nowMs: number): boolean {
  return `${date}T${time}` > wallClock(nowMs, block.utcOffset).toISOString().slice(0, 16);
}

/** What a saved booking occupies, read back from its Submissions row (rows without a valid time are ignored) */
export function busyFrom(rows: { time?: unknown; minutes?: unknown }[]): Busy[] {
  const busy: Busy[] = [];
  for (const row of rows) {
    const time = typeof row.time === 'string' && /^\d{2}:\d{2}$/.test(row.time) ? row.time : null;
    const minutes = Number(row.minutes);
    if (time && minutes > 0) busy.push({ start: toMinutes(time), end: toMinutes(time) + minutes });
  }
  return busy;
}

/** The columns a booking has under Submissions */
export function bookingRecord(block: BookingBlock, serviceIndex: number, date: string, time: string, name: string, phone: string): Record<string, string> {
  const service = block.services[serviceIndex]!;
  return {
    service: service.name,
    ...(service.price ? { price: service.price } : null),
    date,
    time,
    minutes: String(service.minutes),
    name,
    ...(phone ? { phone } : null),
  };
}

/** Whether a Submissions row is a booking (so deleting it gives the time back) */
export const isBookingRecord = (data: Record<string, unknown>): boolean =>
  typeof data.date === 'string' && /^\d{2}:\d{2}$/.test(String(data.time)) && Number(data.minutes) > 0;

// ---- Services taken from a Price list or a Feature list ----
//
// A booking block can use the entries of a block the owner already has, so the services are written once. The
// length of a service is read from its text ("45 min", "1 h 30"); the price is what is left of it.

export type BookingService = BookingBlock['services'][number];
type RowsBlock = Extract<AppBlock, { type: 'rows' }>;
type ListBlock = Extract<AppBlock, { type: 'list' }>;
export type ServiceSource = RowsBlock | ListBlock;

export const DEFAULT_SERVICE_MINUTES = 30;
export const MAX_SERVICES = 12;

/** Blocks whose entries can become the services of a booking */
export const isServiceSource = (block: AppBlock): block is ServiceSource => block.type === 'rows' || block.type === 'list';

const HOURS = '(\\d+(?:[.,]\\d+)?)\\s*(?:hours?|hrs?|h|часа?|часов|ч)(?![\\p{L}])';
const MINUTES = '(\\d+)\\s*(?:minutes?|mins?|m|минуты?|минут|мин)(?![\\p{L}])';
const clampMinutes = (n: number) => Math.min(480, Math.max(5, Math.round(n / 5) * 5));

/** How long a text says something takes: "45 min", "1h", "1 h 30 min". `bare` also takes a lone number as minutes. */
export function minutesIn(text: string, bare = false): number | undefined {
  const hours = new RegExp(HOURS, 'iu').exec(text);
  const minutes = new RegExp(MINUTES, 'iu').exec(text);
  if (hours || minutes) return clampMinutes(Number(hours?.[1]?.replace(',', '.') ?? 0) * 60 + Number(minutes?.[1] ?? 0));
  return bare && /^\s*\d{1,3}\s*$/.test(text) ? clampMinutes(Number(text)) : undefined;
}

/** A text without the length in it, and without the separators it leaves behind: "20 € · 45 min" is "20 €" */
export const withoutDuration = (text: string): string =>
  text
    .replace(new RegExp(HOURS, 'giu'), '')
    .replace(new RegExp(MINUTES, 'giu'), '')
    .replace(/^[\s·|/,;:–—-]+|[\s·|/,;:–—-]+$/g, '')
    .replace(/\s{2,}/g, ' ');

const PRICE_FIELD = /price|cost|цен|стоим|€|\$/i;
const LENGTH_FIELD = /durat|length|how long|time|min|длит|врем|мин/i;

/** One service per entry of the block. Rows: label is the name and value the price and length. Feature list: the title is the name, and its price and duration fields (found by their label) the rest. */
export function servicesFrom(source: ServiceSource, defaultMinutes = DEFAULT_SERVICE_MINUTES): BookingService[] {
  const field = (re: RegExp) => source.fields?.find((f) => re.test(f.label))?.key;
  if (source.type === 'rows') {
    // A row's own "Duration" field, when it has one, tells how long the service takes
    const rowLength = field(LENGTH_FIELD);
    return source.rows.map((row) => {
      const length = rowLength ? row.values?.[rowLength] : undefined;
      return {
        name: row.label,
        ...(withoutDuration(row.value) ? { price: withoutDuration(row.value).slice(0, 30) } : null),
        minutes: (length ? minutesIn(length, true) : undefined) ?? minutesIn(row.value) ?? minutesIn(row.label) ?? defaultMinutes,
      };
    });
  }
  const priceKey = field(PRICE_FIELD);
  const lengthKey = field(LENGTH_FIELD);
  return source.items.map((item) => {
    const price = priceKey ? item.values?.[priceKey]?.trim() : undefined;
    const length = lengthKey ? item.values?.[lengthKey] : undefined;
    return {
      name: item.title.slice(0, 60),
      ...(price ? { price: price.slice(0, 30) } : null),
      minutes: (length ? minutesIn(length, true) : undefined) ?? minutesIn(item.text ?? '') ?? defaultMinutes,
    };
  });
}

type ProductBlock = Extract<AppBlock, { type: 'product' }>;
/** `servicesFrom` set to this means every product the app sells (see sourceServices) */
export const ALL_PRODUCTS = 'products';

/** A product the app sells as a service: its title, its price in Stars, and a length read from its text ("45 min"), else the default */
export function productService(product: ProductBlock, defaultMinutes = DEFAULT_SERVICE_MINUTES): BookingService {
  return {
    name: product.title.slice(0, 60),
    price: `${product.price} ⭐`,
    minutes: minutesIn(product.description ?? '') ?? minutesIn(product.title) ?? defaultMinutes,
  };
}

/**
 * The services a choice of source stands for: a Price list or Feature list (one per entry), a single product, or
 * every product of the app (`ALL_PRODUCTS`). Nothing when the source is gone, so the booking falls back to its own list.
 */
export function sourceServices(pick: string | undefined, blocks: AppBlock[], defaultMinutes = DEFAULT_SERVICE_MINUTES): BookingService[] {
  if (!pick) return [];
  if (pick === ALL_PRODUCTS) return blocks.flatMap((b) => (b.type === 'product' ? [productService(b, defaultMinutes)] : [])).slice(0, MAX_SERVICES);
  const source = blocks.find((b) => b.id === pick);
  if (!source) return [];
  if (source.type === 'product') return [productService(source, defaultMinutes)];
  return isServiceSource(source) ? servicesFrom(source, defaultMinutes).slice(0, MAX_SERVICES) : [];
}

/** The booking block as it works: when it takes its services from other blocks (a list, a product, all products), those entries replace its own list (a missing or empty source falls back to the block's own services) */
export function resolveBooking(block: BookingBlock, blocks: AppBlock[]): BookingBlock {
  const services = sourceServices(block.servicesFrom, blocks, block.defaultMinutes);
  return services.length ? { ...block, services } : block;
}

/** A new booking block that takes its services from `source`, with ordinary opening hours (the owner sets them next) */
export function bookingFrom(source: ServiceSource, id: string, texts: { title: string; formName: string; button: string; success: string }, utcOffset: number): BookingBlock {
  const services = servicesFrom(source).slice(0, MAX_SERVICES);
  return {
    id,
    type: 'booking',
    title: texts.title,
    formName: texts.formName,
    // Kept as the block's own list, which is what shows if the source block is deleted later
    services: services.length ? services : [{ name: texts.title, minutes: DEFAULT_SERVICE_MINUTES }],
    servicesFrom: source.id,
    days: [1, 2, 3, 4, 5],
    opens: '09:00',
    closes: '17:00',
    stepMinutes: 30,
    daysAhead: 14,
    utcOffset,
    askPhone: true,
    submitLabel: texts.button,
    successText: texts.success,
  };
}
