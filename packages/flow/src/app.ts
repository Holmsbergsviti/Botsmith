import { z } from 'zod';

// A Mini App is a single page that opens inside Telegram. It is a list of blocks
// rendered top to bottom, edited in the dashboard and served by Botsmith.

const id = z.string().min(1).max(24);
const url = z.string().url();

export const appFieldTypes = ['text', 'number', 'email', 'phone', 'longtext'] as const;

const header = z.object({
  id,
  type: z.literal('header'),
  title: z.string().min(1).max(80),
  subtitle: z.string().max(200).optional(),
  imageUrl: url.optional(),
});

const text = z.object({
  id,
  type: z.literal('text'),
  text: z.string().min(1).max(4000),
});

const image = z.object({
  id,
  type: z.literal('image'),
  url,
  caption: z.string().max(200).optional(),
});

const button = z.object({
  id,
  type: z.literal('button'),
  label: z.string().min(1).max(40),
  // link: open a web page or t.me link. close: close the app and return to the chat.
  action: z.enum(['link', 'close']),
  url: url.optional(),
});

const product = z.object({
  id,
  type: z.literal('product'),
  title: z.string().min(1).max(32),
  description: z.string().max(255).optional(),
  imageUrl: url.optional(),
  // Price in Telegram Stars
  price: z.number().int().positive().max(100000),
});

const form = z.object({
  id,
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
  type: z.literal('progress'),
  label: z.string().min(1).max(80),
  goal: z.number().positive().max(1e9),
  source: z.enum(['stars', 'submissions']),
  formName: z.string().max(64).optional(),
});

const leaderboard = z.object({
  id,
  type: z.literal('leaderboard'),
  title: z.string().min(1).max(80),
  limit: z.number().int().min(3).max(50),
});

const divider = z.object({ id, type: z.literal('divider') });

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
]);

export const appSchema = z
  .object({
    version: z.literal(1),
    // Shown on the bot's menu button and on "Open app" buttons
    buttonText: z.string().min(1).max(30),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    blocks: z.array(appBlockSchema).max(60),
  })
  .superRefine((app, ctx) => {
    const ids = new Set<string>();
    for (const b of app.blocks) {
      if (ids.has(b.id)) ctx.addIssue({ code: 'custom', message: `Duplicate block id "${b.id}"` });
      ids.add(b.id);
      if (b.type === 'button' && b.action === 'link' && !b.url) {
        ctx.addIssue({ code: 'custom', message: `Button "${b.label}" needs a link` });
      }
    }
  });

export type AppBlock = z.infer<typeof appBlockSchema>;
export type AppBlockType = AppBlock['type'];
export type MiniApp = z.infer<typeof appSchema>;
export type AppFieldType = (typeof appFieldTypes)[number];

/** Live values the server adds when serving a published app. */
export interface AppStats {
  /** progress block id -> current value */
  progress: Record<string, number>;
  /** Top payers by Stars spent in this app */
  leaderboard: { name: string; stars: number }[];
}

export const appInvoicePayload = (productId: string) => `a:${productId}`;

export const emptyApp: MiniApp = {
  version: 1,
  buttonText: 'Open app',
  accent: '#1E1B4B',
  blocks: [
    { id: 'hdr', type: 'header', title: 'Welcome!', subtitle: 'This page opens right inside Telegram.' },
    { id: 'txt', type: 'text', text: 'Add products, forms, a goal tracker and more from the left panel.' },
  ],
};
