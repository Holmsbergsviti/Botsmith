import { z } from 'zod';

// A Mini App is a single page that opens inside Telegram. It is a list of blocks
// rendered top to bottom, edited in the dashboard and served by Botsmith.

const id = z.string().min(1).max(24);
const url = z.string().url();

// Every block can be resized to any size. Width: how much of the row it takes, so blocks can sit side by side.
// Height: a minimum height; pictures and videos become that tall (cropped to fit).
// The page is a grid of 120 columns, so `w` (how many a block takes) and `x` (the column it starts at) are
// fine enough to feel free: 1 column is under 1% of the width. Without `x` the block follows the one before.
// `width`, `height` and `col` are the older preset sizes (a twelfth of the row per column); they still work.
export const blockWidths = ['full', 'twothirds', 'half', 'third'] as const;
export const blockHeights = ['small', 'medium', 'large'] as const;
export const GRID_COLUMNS = 120;
/** The narrowest a block can be, a tenth of the row */
export const MIN_SPAN = 12;
export const MIN_HEIGHT_PX = 24;
export const MAX_HEIGHT_PX = 1200;
export const widthSpans: Record<(typeof blockWidths)[number], number> = { full: 120, twothirds: 80, half: 60, third: 40 };
/** The pixel height each preset stands for: pictures and videos become this tall, other blocks are at least this tall */
const mediaHeights: Record<(typeof blockHeights)[number], number> = { small: 112, medium: 176, large: 288 };
const boxHeights: Record<(typeof blockHeights)[number], number> = { small: 96, medium: 160, large: 256 };
const mediaTypes = new Set<string>(['image', 'gallery', 'video']);
const LEGACY_COLUMN = GRID_COLUMNS / 12;
// Animations: how a block appears when it scrolls into view (or, for pulse, keeps drawing the eye),
// how fast, and after how long. Page transitions animate the switch between pages.
export const blockAnimations = ['fade', 'up', 'down', 'left', 'right', 'zoom', 'pulse'] as const;
export const animSpeeds = ['fast', 'normal', 'slow'] as const;
export const animDelays = ['short', 'long'] as const;
export const pageTransitions = ['none', 'fade', 'slide'] as const;
// Looks: colours, text and box styling for a block or for one part of it (a button). Everything is optional,
// and what is left out keeps the app's own look (Telegram's theme colours and the accent colour).
export const appFonts = ['serif', 'mono', 'rounded', 'display', 'handwriting', 'elegant', 'modern'] as const;
export const fontWeights = ['normal', 'medium', 'bold'] as const;
export const textAligns = ['left', 'center', 'right'] as const;
export const shadows = ['soft', 'medium', 'strong'] as const;
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const partStyleSchema = z.object({
  /** Text colour */
  color: hex.optional(),
  /** Background colour */
  bg: hex.optional(),
  /** Text size in pixels */
  size: z.number().int().min(10).max(64).optional(),
  weight: z.enum(fontWeights).optional(),
  italic: z.boolean().optional(),
  align: z.enum(textAligns).optional(),
  font: z.enum(appFonts).optional(),
  /** Corner radius in pixels */
  radius: z.number().int().min(0).max(40).optional(),
  /** Space inside the box in pixels */
  pad: z.number().int().min(0).max(48).optional(),
  borderWidth: z.number().int().min(0).max(8).optional(),
  borderColor: hex.optional(),
  shadow: z.enum(shadows).optional(),
  /** A small emoji or picture next to the text */
  emoji: z.string().max(8).optional(),
  imageUrl: url.optional(),
  iconSize: z.number().int().min(12).max(64).optional(),
  iconSide: z.enum(['left', 'right']).optional(),
});
export type PartStyle = z.infer<typeof partStyleSchema>;

export const appCorners = ['sharp', 'soft', 'round'] as const;
/**
 * The look of the whole app. A colour left out keeps Telegram's own (so the app follows the person's light or dark
 * theme); the font and the corners left out are the app's default. Styles on a block or a part sit on top of this.
 */
export const appThemeSchema = z.object({
  /** Page background */
  bg: hex.optional(),
  /** Text */
  text: hex.optional(),
  /** Secondary text: captions and hints */
  hint: hex.optional(),
  /** Cards and boxes */
  card: hex.optional(),
  /** The font of every text that does not pick its own */
  font: z.enum(appFonts).optional(),
  /** How round the corners of cards, buttons and fields are; soft when left out */
  corners: z.enum(appCorners).optional(),
});
export type AppTheme = z.infer<typeof appThemeSchema>;
/** The key of the style that belongs to the whole block; other keys name a part of it, e.g. "button" */
export const BLOCK_PART = 'block';
const MAX_STYLED_PARTS = 40;
const styles = z
  .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9.]{0,31}$/), partStyleSchema)
  .refine((all) => Object.keys(all).length <= MAX_STYLED_PARTS, { message: 'Too many styled parts' });
const layout = {
  styles: styles.optional(),
  anim: z.enum(blockAnimations).optional(),
  animSpeed: z.enum(animSpeeds).optional(),
  animDelay: z.enum(animDelays).optional(),
  w: z.number().int().min(MIN_SPAN).max(GRID_COLUMNS).optional(),
  x: z.number().int().min(1).max(GRID_COLUMNS).optional(),
  h: z.number().int().min(MIN_HEIGHT_PX).max(MAX_HEIGHT_PX).optional(),
  width: z.enum(blockWidths).optional(),
  height: z.enum(blockHeights).optional(),
  col: z.number().int().min(1).max(12).optional(),
};

export const appFieldTypes = ['text', 'number', 'email', 'phone', 'longtext'] as const;

const header = z.object({
  id,
  ...layout,
  type: z.literal('header'),
  title: z.string().min(1).max(80),
  subtitle: z.string().max(200).optional(),
  imageUrl: url.optional(),
});

const text = z.object({
  id,
  ...layout,
  type: z.literal('text'),
  text: z.string().min(1).max(4000),
});

const image = z.object({
  id,
  ...layout,
  type: z.literal('image'),
  url,
  caption: z.string().max(200).optional(),
});

const button = z.object({
  id,
  ...layout,
  type: z.literal('button'),
  label: z.string().min(1).max(40),
  // link: open a web page or t.me link. close: close the app and return to the chat.
  // page: go to another page of the app (`page` is its id; empty means the home page).
  action: z.enum(['link', 'close', 'page']),
  url: url.optional(),
  page: z.string().max(40).optional(),
});

const product = z.object({
  id,
  ...layout,
  type: z.literal('product'),
  title: z.string().min(1).max(32),
  description: z.string().max(255).optional(),
  imageUrl: url.optional(),
  // Price in Telegram Stars
  price: z.number().int().positive().max(100000),
});

const form = z.object({
  id,
  ...layout,
  type: z.literal('form'),
  formName: z.string().min(1).max(64),
  fields: z
    .array(
      z.object({
        name: z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,31}$/),
        label: z.string().min(1).max(60),
        type: z.enum(appFieldTypes),
        required: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(12),
  submitLabel: z.string().min(1).max(30),
  successText: z.string().max(300).optional(),
});

// Live numbers computed by the server: Stars paid in this app, or form submissions
const progress = z.object({
  id,
  ...layout,
  type: z.literal('progress'),
  label: z.string().min(1).max(80),
  goal: z.number().positive().max(1e9),
  source: z.enum(['stars', 'submissions']),
  formName: z.string().max(64).optional(),
});

const leaderboard = z.object({
  id,
  ...layout,
  type: z.literal('leaderboard'),
  title: z.string().min(1).max(80),
  limit: z.number().int().min(3).max(50),
});

const divider = z.object({ id, ...layout, type: z.literal('divider') });

// Questions people can tap to open
const faq = z.object({
  id,
  ...layout,
  type: z.literal('faq'),
  title: z.string().max(80).optional(),
  items: z.array(z.object({ q: z.string().min(1).max(200), a: z.string().min(1).max(1000) })).min(1).max(20),
});

// Pictures in a two-column grid
const gallery = z.object({
  id,
  ...layout,
  type: z.literal('gallery'),
  images: z.array(z.object({ url, caption: z.string().max(80).optional() })).min(1).max(12),
});

// Live countdown to a date, e.g. a launch or an event
const countdown = z.object({
  id,
  ...layout,
  type: z.literal('countdown'),
  label: z.string().min(1).max(80),
  until: z.string().datetime(),
  doneText: z.string().max(120).optional(),
});

// Tap to call, email, or open the map
const contact = z.object({
  id,
  ...layout,
  type: z.literal('contact'),
  phone: z.string().max(30).optional(),
  email: z.string().email().max(120).optional(),
  address: z.string().max(200).optional(),
  mapUrl: url.optional(),
  hours: z.string().max(200).optional(),
});

// Visitors pick a service, a day and a free time. Each booking is saved under Submissions in `formName`.
// Days are 0 (Sunday) to 6 (Saturday); times are "HH:MM" on the business's clock, `utcOffset` minutes from UTC.
const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const booking = z.object({
  id,
  ...layout,
  type: z.literal('booking'),
  title: z.string().max(80).optional(),
  formName: z.string().min(1).max(64),
  services: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        price: z.string().max(30).optional(),
        /** How long it takes, which is how long the time is blocked */
        minutes: z.number().int().min(5).max(480),
      }),
    )
    .min(1)
    .max(12),
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  opens: clockTime,
  closes: clockTime,
  /** Gap between start times; 30 when left out */
  stepMinutes: z.number().int().min(5).max(240).optional(),
  /** How many days from today people can book */
  daysAhead: z.number().int().min(1).max(90),
  utcOffset: z.number().int().min(-720).max(840),
  /** The id of a Price list, Feature list or product block, or "products" for every product, whose entries are the services instead of `services` (see resolveBooking) */
  servicesFrom: z.string().max(40).optional(),
  /** A button shown once a booking is made: open a website or a page of the app (to leave a comment, say) */
  afterLink: z
    .object({
      label: z.string().min(1).max(40),
      action: z.enum(['link', 'page']),
      url: url.optional(),
      /** The page to go to; empty means the home page */
      page: z.string().max(40).optional(),
    })
    .optional(),
  /** How long a service takes when its entry does not say (30 when left out) */
  defaultMinutes: z.number().int().min(5).max(480).optional(),
  askPhone: z.boolean().optional(),
  submitLabel: z.string().max(30).optional(),
  successText: z.string().max(300).optional(),
});

// The visitor's own list (films to watch, wishes, notes), saved to their account in this bot.
// Same storage as the bot's "Save to list" and "Show list" blocks: a list with the same name is the same list.
const mylist = z.object({
  id,
  ...layout,
  type: z.literal('mylist'),
  title: z.string().max(80).optional(),
  list: z.string().trim().min(1).max(40),
  placeholder: z.string().max(80).optional(),
  emptyText: z.string().max(200).optional(),
});

// A YouTube or Vimeo video, or a direct .mp4 link
const video = z.object({
  id,
  ...layout,
  type: z.literal('video'),
  url,
  caption: z.string().max(200).optional(),
});

// Extra fields the owner adds to every point of a list or row of a price list (a price, a duration, a short
// description...). Each has a key (f1, f2...) that rows keep their values under, so renaming or reordering a field loses nothing.
export const MAX_LIST_FIELDS = 8;
const listFieldKey = z.string().regex(/^f[0-9]{1,2}$/);
const listField = z.object({ key: listFieldKey, label: z.string().min(1).max(30) });

// Features, benefits, steps or a menu of services, each with an emoji and any extra fields
const list = z.object({
  id,
  ...layout,
  type: z.literal('list'),
  title: z.string().max(80).optional(),
  fields: z.array(listField).max(MAX_LIST_FIELDS).optional(),
  items: z
    .array(
      z.object({
        emoji: z.string().max(8).optional(),
        title: z.string().min(1).max(80),
        text: z.string().max(300).optional(),
        values: z.record(listFieldKey, z.string().max(120)).optional(),
      }),
    )
    .min(1)
    .max(20),
});

// What customers say
const reviews = z.object({
  id,
  ...layout,
  type: z.literal('reviews'),
  title: z.string().max(80).optional(),
  items: z.array(z.object({ name: z.string().min(1).max(60), text: z.string().min(1).max(500), rating: z.number().int().min(1).max(5) })).min(1).max(12),
});

// Two columns: a price list, opening hours, a schedule. Extra fields (a short description...) show under the left side.
const rows = z.object({
  id,
  ...layout,
  type: z.literal('rows'),
  title: z.string().max(80).optional(),
  fields: z.array(listField).max(MAX_LIST_FIELDS).optional(),
  rows: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        value: z.string().min(1).max(80),
        values: z.record(listFieldKey, z.string().max(120)).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export const appBlockSchema = z.discriminatedUnion('type', [
  header,
  text,
  image,
  button,
  product,
  form,
  progress,
  leaderboard,
  divider,
  faq,
  gallery,
  countdown,
  contact,
  video,
  list,
  reviews,
  rows,
  mylist,
  booking,
]);

// An app can have several pages. The first one ("home") is `blocks`; the others are `pages`.
export const HOME_PAGE = 'home';
export const appNavStyles = ['menu', 'tabs'] as const;
/**
 * Where the menu button (☰) sits: in the bar along the top (left, centre, right), or floating over the page in
 * a corner. Left in the bar is the default.
 */
export const menuPositions = ['left', 'center', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type MenuPosition = (typeof menuPositions)[number];

export const appPageSchema = z.object({
  id,
  title: z.string().min(1).max(24),
  // A short emoji shown next to the title in the menu and the tabs
  icon: z.string().max(8).optional(),
  blocks: z.array(appBlockSchema).max(60),
});

export const appSchema = z
  .object({
    version: z.literal(1),
    // Shown on the bot's menu button and on "Open app" buttons
    buttonText: z.string().min(1).max(30),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    // The home page
    blocks: z.array(appBlockSchema).max(60),
    homeTitle: z.string().max(24).optional(),
    homeIcon: z.string().max(8).optional(),
    // More pages, reached from a menu (☰) or tabs along the bottom
    pages: z.array(appPageSchema).max(9).optional(),
    theme: appThemeSchema.optional(),
    nav: z.enum(appNavStyles).optional(),
    menuPos: z.enum(menuPositions).optional(),
    // The menu button's own look: colours, corners, border, shadow, icon (emoji or picture) and its size
    menuStyle: partStyleSchema.optional(),
    // The page list that opens from the menu button: its box (colour, corners, border, shadow) and its text
    menuListStyle: partStyleSchema.optional(),
    transition: z.enum(pageTransitions).optional(),
  })
  .superRefine((app, ctx) => {
    const ids = new Set<string>();
    const pageIds = new Set<string>();
    for (const page of app.pages ?? []) {
      if (page.id === HOME_PAGE || pageIds.has(page.id)) ctx.addIssue({ code: 'custom', message: `Duplicate page id "${page.id}"` });
      pageIds.add(page.id);
    }
    for (const b of allBlocks(app)) {
      if (ids.has(b.id)) ctx.addIssue({ code: 'custom', message: `Duplicate block id "${b.id}"` });
      ids.add(b.id);
      if (b.type === 'button' && b.action === 'link' && !b.url) {
        ctx.addIssue({ code: 'custom', message: `Button "${b.label}" needs a link` });
      }
      if (b.type === 'list' && new Set(b.fields?.map((f) => f.key)).size !== (b.fields?.length ?? 0)) {
        ctx.addIssue({ code: 'custom', message: 'Two fields of a list have the same key' });
      }
      if (b.type === 'booking' && b.afterLink?.action === 'link' && !b.afterLink.url) {
        ctx.addIssue({ code: 'custom', message: `The button after booking "${b.afterLink.label}" needs a link` });
      }
      if (b.type === 'booking') {
        if (b.opens >= b.closes) ctx.addIssue({ code: 'custom', message: 'The booking block must open before it closes' });
        if (new Set(b.days).size !== b.days.length) ctx.addIssue({ code: 'custom', message: 'The booking block lists a day twice' });
        const longest = Math.max(...b.services.map((s) => s.minutes));
        const [oh = 0, om = 0] = b.opens.split(':').map(Number);
        const [ch = 0, cm = 0] = b.closes.split(':').map(Number);
        if (ch * 60 + cm - (oh * 60 + om) < longest) ctx.addIssue({ code: 'custom', message: 'A service takes longer than the opening hours' });
      }
      if (b.type === 'contact' && !(b.phone || b.email || b.address || b.mapUrl || b.hours)) {
        ctx.addIssue({ code: 'custom', message: 'The contact card needs at least one detail' });
      }
    }
  });

export interface AppPage {
  /** HOME_PAGE for the first page */
  id: string;
  title: string;
  icon?: string;
  blocks: AppBlock[];
}

/** Every page of an app, the home page first. `homeFallback` names the home page when the owner has not. */
export function appPages(app: Pick<MiniApp, 'blocks' | 'pages' | 'homeTitle' | 'homeIcon'>, homeFallback = 'Home'): AppPage[] {
  return [
    { id: HOME_PAGE, title: app.homeTitle?.trim() || homeFallback, icon: app.homeIcon, blocks: app.blocks },
    ...(app.pages ?? []),
  ];
}

/** Every block of every page (what to search when looking a block up by id) */
export function allBlocks(app: Pick<MiniApp, 'blocks' | 'pages'>): AppBlock[] {
  return [...app.blocks, ...(app.pages ?? []).flatMap((p) => p.blocks)];
}

/** A copy of the app with one page's blocks changed */
export function withPageBlocks<A extends Pick<MiniApp, 'blocks' | 'pages'>>(app: A, pageId: string, fn: (blocks: AppBlock[]) => AppBlock[]): A {
  if (pageId === HOME_PAGE || !app.pages?.some((p) => p.id === pageId)) return { ...app, blocks: fn(app.blocks) };
  return { ...app, pages: app.pages.map((p) => (p.id === pageId ? { ...p, blocks: fn(p.blocks) } : p)) };
}

/** A copy of the app with every block (on every page) run through `fn`; blocks it returns unchanged stay as they were */
export function mapBlocks<A extends Pick<MiniApp, 'blocks' | 'pages'>>(app: A, fn: (block: AppBlock) => AppBlock): A {
  return { ...app, blocks: app.blocks.map(fn), pages: app.pages?.map((p) => ({ ...p, blocks: p.blocks.map(fn) })) };
}

/** Moves blocks (found on whichever page they are on) to the end of a page. Nothing changes if the page does not exist. */
export function moveBlocksToPage<A extends Pick<MiniApp, 'blocks' | 'pages'>>(app: A, ids: string[], pageId: string): A {
  const wanted = new Set(ids);
  const target = pageId === HOME_PAGE ? app.blocks : app.pages?.find((p) => p.id === pageId)?.blocks;
  if (!target) return app;
  // Blocks that are already there stay where they are; the rest leave their page in the order they had
  const moving = allBlocks(app).filter((b) => wanted.has(b.id) && !target.includes(b));
  if (!moving.length) return app;
  const gone = new Set(moving.map((b) => b.id));
  const keep = (blocks: AppBlock[]) => blocks.filter((b) => !gone.has(b.id));
  return withPageBlocks(
    { ...app, blocks: keep(app.blocks), pages: app.pages?.map((p) => ({ ...p, blocks: keep(p.blocks) })) },
    pageId,
    (blocks) => [...blocks, ...moving],
  );
}

/**
 * Copies of blocks ready to paste into `app` (maybe another app): each gets a new id that no block of `app` has,
 * and a button that goes to a page `app` does not have goes home instead.
 */
export function copyBlocks(blocks: AppBlock[], app: Pick<MiniApp, 'blocks' | 'pages'>, newId: () => string): AppBlock[] {
  const taken = new Set(allBlocks(app).map((b) => b.id));
  const pages = new Set((app.pages ?? []).map((p) => p.id));
  return blocks.map((block) => {
    let id = newId();
    while (taken.has(id)) id = newId();
    taken.add(id);
    const copy: AppBlock = { ...structuredClone(block), id };
    return copy.type === 'button' && copy.action === 'page' && copy.page && !pages.has(copy.page) ? { ...copy, page: HOME_PAGE } : copy;
  });
}

export type AppBlock = z.infer<typeof appBlockSchema>;
export type AppBlockType = AppBlock['type'];
export type MiniApp = z.infer<typeof appSchema>;
export type BlockAnimation = (typeof blockAnimations)[number];
export type AnimSpeed = (typeof animSpeeds)[number];
export type AnimDelay = (typeof animDelays)[number];
export type PageTransition = (typeof pageTransitions)[number];
export type AppNavStyle = (typeof appNavStyles)[number];
export type BlockWidth = (typeof blockWidths)[number];
export type BlockHeight = (typeof blockHeights)[number];
type Sized = { type?: string; w?: number; x?: number; h?: number; width?: BlockWidth; height?: BlockHeight; col?: number };

/** How many of the 120 columns a block takes */
export const blockSpan = (block: Sized): number => block.w ?? widthSpans[block.width ?? 'full'];

/** The column a block starts at, kept inside the page: undefined means "follow the previous block" */
export function blockStart(block: Sized): number | undefined {
  const span = blockSpan(block);
  const start = block.x ?? (block.col === undefined ? undefined : (block.col - 1) * LEGACY_COLUMN + 1);
  if (start === undefined || span >= GRID_COLUMNS) return undefined;
  return Math.min(Math.max(start, 1), GRID_COLUMNS - span + 1);
}

/** The first column that centres a block of this many columns */
export const centeredStart = (span: number): number => Math.round((GRID_COLUMNS - span) / 2) + 1;

/** The pixel height of a small, medium or large block of this type */
export const heightPresetPx = (block: Sized, preset: BlockHeight): number => (mediaTypes.has(block.type ?? '') ? mediaHeights : boxHeights)[preset];

/** A block's height in pixels, or undefined when it sizes itself */
export const blockHeightPx = (block: Sized): number | undefined => block.h ?? (block.height ? heightPresetPx(block, block.height) : undefined);

/** A new size for a block. Leave a key out to keep it; `undefined` lets that part size itself (full width, follow the block before, auto height). */
export interface SizePatch {
  w?: number;
  x?: number;
  h?: number;
}

/**
 * The block with a new size. This is the one place sizes are written: the older width, col and height
 * presets are turned into exact values and cleared, and the result is kept inside the page.
 */
export function resizeBlock<B extends Sized>(block: B, patch: SizePatch): B {
  const span = blockSpan(block);
  const merged = { w: span < GRID_COLUMNS ? span : undefined, x: blockStart(block), h: blockHeightPx(block), ...patch };
  const w = merged.w === undefined || merged.w >= GRID_COLUMNS ? undefined : Math.min(Math.max(merged.w, MIN_SPAN), GRID_COLUMNS);
  const x = w === undefined || merged.x === undefined ? undefined : Math.min(Math.max(merged.x, 1), GRID_COLUMNS - w + 1);
  const h = merged.h === undefined ? undefined : Math.min(Math.max(merged.h, MIN_HEIGHT_PX), MAX_HEIGHT_PX);
  return { ...block, w, x, h, width: undefined, col: undefined, height: undefined };
}

/** The style of one part of a block (BLOCK_PART for the block itself), or undefined when it has none */
export const partStyle = (block: { styles?: Record<string, PartStyle> }, part: string): PartStyle | undefined => block.styles?.[part];

/**
 * The block with a part's style changed. A key set to `undefined` is removed, and a part with nothing left is
 * dropped, so apps only keep the styles that are in use.
 */
export function stylePart<B extends { styles?: Record<string, PartStyle> }>(block: B, part: string, patch: Partial<PartStyle>): B {
  const next = Object.fromEntries(Object.entries({ ...block.styles?.[part], ...patch }).filter(([, v]) => v !== undefined)) as PartStyle;
  const rest = Object.fromEntries(Object.entries(block.styles ?? {}).filter(([key]) => key !== part));
  const all = Object.keys(next).length ? { ...rest, [part]: next } : rest;
  return { ...block, styles: Object.keys(all).length ? all : undefined };
}

// Rows inside a block (FAQ questions, list points, prices, reviews, form fields, gallery pictures) are styled by
// their place in the list: "items.2.q" is the third question's text, and "items.q" every question at once.
// A row's own style wins over the one for all rows.

/** The style key of one field of one row */
export const rowPart = (array: string, index: number, field: string) => `${array}.${index}.${field}`;
/** The style key of one field of every row */
export const rowGroup = (array: string, field: string) => `${array}.${field}`;
/** Which row and field a style key is about; `index` is left out for the key that covers every row */
export function parseRowPart(key: string): { array: string; index?: number; field: string } | null {
  const row = /^([a-zA-Z]+)\.(\d+)\.([a-zA-Z][a-zA-Z0-9]*)$/.exec(key);
  if (row) return { array: row[1]!, index: Number(row[2]), field: row[3]! };
  const group = /^([a-zA-Z]+)\.([a-zA-Z][a-zA-Z0-9]*)$/.exec(key);
  return group ? { array: group[1]!, field: group[2]! } : null;
}

/** Where a row went when the list changed: its new place, or null when it was removed */
export type RowRemap = (index: number) => number | null;

/** The block with its rows' styles moved to follow the rows when they are reordered, removed or inserted */
export function reindexRows<B extends { styles?: Record<string, PartStyle> }>(block: B, array: string, remap: RowRemap | undefined): B {
  if (!remap || !block.styles) return block;
  const moved: Record<string, PartStyle> = {};
  let touched = false;
  for (const [key, style] of Object.entries(block.styles)) {
    const parsed = parseRowPart(key);
    if (!parsed || parsed.array !== array || parsed.index === undefined) {
      moved[key] = style;
      continue;
    }
    touched = true;
    const to = remap(parsed.index);
    if (to !== null) moved[rowPart(array, to, parsed.field)] = style;
  }
  if (!touched) return block;
  return { ...block, styles: Object.keys(moved).length ? moved : undefined };
}

/** The block without the styles of one field (of every row and of each one), e.g. after the field was removed */
export function dropRowField<B extends { styles?: Record<string, PartStyle> }>(block: B, array: string, field: string): B {
  if (!block.styles) return block;
  const kept = Object.fromEntries(
    Object.entries(block.styles).filter(([key]) => {
      const parsed = parseRowPart(key);
      return !(parsed && parsed.array === array && parsed.field === field);
    }),
  );
  return Object.keys(kept).length === Object.keys(block.styles).length ? block : { ...block, styles: Object.keys(kept).length ? kept : undefined };
}

/** What a visitor can do with their list in a Mini App */
export type AppListOp = { op: 'list' } | { op: 'add'; text: string } | { op: 'toggle'; itemId: string } | { op: 'remove'; itemId: string };

export type AppFieldType = (typeof appFieldTypes)[number];

/** Live values the server adds when serving a published app. */
export interface AppStats {
  /** progress block id -> current value */
  progress: Record<string, number>;
  /** Top payers by Stars spent in this app */
  leaderboard: { name: string; stars: number }[];
}

/** An embeddable player address for a YouTube or Vimeo link, or null for a direct video file. */
export function videoEmbedUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (host === 'youtu.be') return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
  if (host === 'youtube.com') {
    const v = u.searchParams.get('v') ?? (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : null);
    if (v) return `https://www.youtube.com/embed/${v}`;
    if (u.pathname.startsWith('/embed/')) return u.toString();
  }
  if (host === 'vimeo.com' && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}`;
  if (host === 'player.vimeo.com') return u.toString();
  return null;
}

export const appInvoicePayload = (productId: string) => `a:${productId}`;

export const emptyApp: MiniApp = {
  version: 1,
  buttonText: 'Open app',
  accent: '#1E1B4B',
  blocks: [
    { id: 'hdr', type: 'header', title: 'Welcome!', subtitle: 'This page opens right inside Telegram.' },
    { id: 'txt', type: 'text', text: 'Add products, forms, a goal tracker and more with the Add button.' },
  ],
};
