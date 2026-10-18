import { z } from 'zod';

// Settings for a Telegram group the bot moderates (it must be an admin there).

export const groupSettingsSchema = z.object({
  welcome: z.object({
    enabled: z.boolean(),
    // {{first_name}} and {{group}} are filled in
    text: z.string().max(2000),
  }),
  captcha: z.object({
    enabled: z.boolean(),
    // Newcomers who don't press the button in time are removed
    timeoutMinutes: z.number().int().min(1).max(60),
  }),
  filters: z.object({
    deleteLinks: z.boolean(),
    deleteForwards: z.boolean(),
    // Messages containing any of these words are deleted
    blockedWords: z.array(z.string().min(1).max(60)).max(100),
  }),
  warnings: z.object({
    // Breaking a filter also gives a warning
    warnOnFilter: z.boolean(),
    limit: z.number().int().min(1).max(10),
    action: z.enum(['mute', 'ban']),
  }),
  rules: z.string().max(4000),
  // For groups and channels that use "Request admin approval" invite links
  joinRequests: z.object({
    autoApprove: z.boolean(),
    // Sent privately to the person who asked to join; empty sends nothing
    message: z.string().max(2000),
  }),
});

export type GroupSettings = z.infer<typeof groupSettingsSchema>;

export const defaultGroupSettings: GroupSettings = {
  welcome: { enabled: true, text: 'Welcome to {{group}}, {{first_name}}! 👋 Please read the /rules.' },
  captcha: { enabled: false, timeoutMinutes: 5 },
  filters: { deleteLinks: false, deleteForwards: false, blockedWords: [] },
  warnings: { warnOnFilter: true, limit: 3, action: 'mute' },
  rules: '1. Be kind.\n2. No spam or ads.\n3. Stay on topic.',
  joinRequests: { autoApprove: false, message: '' },
};

/** Reads stored settings, filling anything missing from the defaults. */
export function readGroupSettings(raw: unknown): GroupSettings {
  const value = (raw ?? {}) as Partial<GroupSettings>;
  const merged = {
    welcome: { ...defaultGroupSettings.welcome, ...value.welcome },
    captcha: { ...defaultGroupSettings.captcha, ...value.captcha },
    filters: { ...defaultGroupSettings.filters, ...value.filters },
    warnings: { ...defaultGroupSettings.warnings, ...value.warnings },
    rules: value.rules ?? defaultGroupSettings.rules,
    joinRequests: { ...defaultGroupSettings.joinRequests, ...value.joinRequests },
  };
  const parsed = groupSettingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaultGroupSettings;
}

const LINK = /(https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]+\.(com|net|org|ru|io|me|xyz|info|app|link)\b)/i;

/** Which filter, if any, a group message breaks. */
export function filterViolation(
  settings: GroupSettings,
  message: { text?: string; caption?: string; forwarded?: boolean; hasLinkEntity?: boolean },
): 'link' | 'forward' | 'word' | null {
  const text = `${message.text ?? ''} ${message.caption ?? ''}`;
  if (settings.filters.deleteForwards && message.forwarded) return 'forward';
  if (settings.filters.deleteLinks && (message.hasLinkEntity || LINK.test(text))) return 'link';
  const lower = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  if (settings.filters.blockedWords.some((w) => w.trim() && lower.includes(` ${w.toLowerCase().trim()} `))) return 'word';
  return null;
}
