import type { FastifyInstance } from 'fastify';
import type { Bot } from '@hob/db';
import { botApi } from './telegram.js';

// Telegram's Managed Bots (Bot API 9.6): the Botsmith bot can ask a person to create a new bot for themselves with
// one tap. The person owns the new bot; the Botsmith bot is told about it and fetches its token, so nobody visits
// @BotFather or copies a token. A draft waits for its bot while `pendingUsername` is set.

/** How long a draft waits for the person to confirm the new bot in Telegram */
export const PENDING_MINUTES = 30;

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/** Telegram's rule for a bot username: starts with a letter, letters, digits and underscores, 5 to 32 characters, ends in "bot" */
export const validUsername = (username: string): boolean => username.length >= 5 && username.length <= 32 && /^[a-z][a-z0-9_]*bot$/i.test(username);

/** A username for a new bot, from the bot's name plus a few random characters so it is very likely free */
export function suggestUsername(name: string, random: () => string = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0')): string {
  let base = name
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => CYRILLIC[c] ?? '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  if (!/^[a-z]/.test(base)) base = `my${base}`.slice(0, 18);
  return `${base}_${random()}_bot`;
}

/** The link that asks the person to create the bot; Telegram shows the name and username ready to confirm */
export const newBotLink = (manager: string, username: string, name: string): string =>
  `https://t.me/newbot/${manager}/${username}?name=${encodeURIComponent(name.slice(0, 64))}`;

// Whether the Botsmith bot may create bots for people (switched on in @BotFather), asked of Telegram now and then
let managerCache: { at: number; value: { username: string | null; managed: boolean } } | undefined;
const MANAGER_TTL_MS = 5 * 60_000;

/**
 * The Botsmith bot's @username and whether to offer "Create my bot in Telegram". It is offered whenever the Botsmith
 * bot exists: Telegram's own `can_manage_bots` answer in getMe can stay "false" long after bot management works (it
 * did here, while creating a bot through the link worked), so it is only kept for diagnosis. Set MANAGED_BOTS=0 to
 * switch the offer off.
 */
export async function managerInfo(): Promise<{ username: string | null; managed: boolean }> {
  const token = process.env.BUILDER_BOT_TOKEN;
  if (!token) return { username: null, managed: false };
  if (managerCache && Date.now() - managerCache.at < MANAGER_TTL_MS) return managerCache.value;
  try {
    const me = await botApi<{ username?: string; can_manage_bots?: boolean }>(token, 'getMe');
    lastMe = { fields: Object.keys(me), can_manage_bots: me.can_manage_bots ?? null };
    managerCache = { at: Date.now(), value: { username: me.username ?? null, managed: !!me.username && process.env.MANAGED_BOTS !== '0' } };
    return managerCache.value;
  } catch (err) {
    lastMe = { error: err instanceof Error ? err.message : 'failed' };
    return { username: null, managed: false };
  }
}

/** What Telegram says about the Botsmith bot's webhook: which updates it asks for, and any delivery trouble (never the address) */
export async function webhookState(): Promise<Record<string, unknown> | null> {
  const token = process.env.BUILDER_BOT_TOKEN;
  if (!token) return null;
  try {
    const info = await botApi<Record<string, unknown>>(token, 'getWebhookInfo');
    return {
      allowed_updates: info.allowed_updates ?? null,
      pending_update_count: info.pending_update_count ?? null,
      last_error_date: info.last_error_date ?? null,
      last_error_message: info.last_error_message ?? null,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'failed' };
  }
}

/** Writes down a managed bot Telegram told us about and what became of it; never fails the update it is part of */
export async function noteManagedEvent(db: Pick<Db, 'managedBotEvent'>, source: string, creatorId: number, botUsername: string | undefined, result: string): Promise<void> {
  try {
    await db.managedBotEvent.create({ data: { source, creatorId: String(creatorId), botUsername: botUsername ?? null, result: result.slice(0, 300) } });
  } catch {
    // only a diagnostic
  }
}

/** The latest few, newest first */
export const lastManagedEvents = (db: Pick<Db, 'managedBotEvent'>, take = 5) =>
  db.managedBotEvent.findMany({ orderBy: { createdAt: 'desc' }, take, select: { createdAt: true, source: true, botUsername: true, result: true } });

/** Scheduler: forget events older than a week */
export async function pruneManagedEvents(db: Pick<Db, 'managedBotEvent'>, now = Date.now()): Promise<void> {
  await db.managedBotEvent.deleteMany({ where: { createdAt: { lt: new Date(now - 7 * 86_400_000) } } });
}

// What Telegram last said, field names only (never the token), so "why is it off?" can be answered
let lastMe: { fields?: string[]; can_manage_bots?: boolean | null; error?: string } | undefined;
export const managerDiagnosis = () => lastMe ?? null;

type Db = FastifyInstance['prisma'];

/** Marks a draft as waiting for its Telegram bot, with the username that was suggested */
export async function startPending(db: Pick<Db, 'bot'>, botId: string, username: string, startFresh: boolean, now = Date.now()): Promise<void> {
  await db.bot.update({
    where: { id: botId },
    data: { pendingUsername: username.toLowerCase(), pendingUntil: new Date(now + PENDING_MINUTES * 60_000), pendingFresh: startFresh },
  });
}

/**
 * The draft a new managed bot belongs to: the one that was waiting for exactly that username, or, if the person
 * changed the username in Telegram, their only waiting draft (when the account is linked to their Telegram).
 */
export async function findPending(db: Pick<Db, 'bot'>, username: string | undefined, creatorId: number, now = Date.now()): Promise<Bot | null> {
  const live = { isDemo: true, pendingUntil: { gt: new Date(now) } };
  if (username) {
    const byName = await db.bot.findFirst({ where: { ...live, pendingUsername: username.toLowerCase() } });
    if (byName) return byName;
  }
  const byPerson = await db.bot.findMany({ where: { ...live, pendingUsername: { not: null }, user: { telegramId: String(creatorId) } }, take: 2 });
  return byPerson.length === 1 ? byPerson[0]! : null;
}

export interface ManagedBotEvent {
  /** Telegram id of the person who created the bot */
  creatorId: number;
  /** The new bot */
  botUser: { id: number; username?: string };
}

export type Claimed = { ok: true; bot: Bot } | { ok: false; reason: 'no-draft' | 'failed'; message?: string };

/** Connects a newly created managed bot to the draft that was waiting for it, and puts the draft live */
export async function claimManagedBot(
  db: Pick<Db, 'bot'>,
  event: ManagedBotEvent,
  deps: { getToken: (botUserId: number) => Promise<string>; goLive: (draft: Bot, token: string, startFresh: boolean) => Promise<Bot> },
  now = Date.now(),
): Promise<Claimed> {
  const draft = await findPending(db, event.botUser.username, event.creatorId, now);
  if (!draft) return { ok: false, reason: 'no-draft' };
  try {
    const token = await deps.getToken(event.botUser.id);
    const bot = await deps.goLive(draft, token, draft.pendingFresh);
    await db.bot.update({ where: { id: draft.id }, data: { pendingUsername: null, pendingUntil: null } });
    return { ok: true, bot };
  } catch (err) {
    return { ok: false, reason: 'failed', message: err instanceof Error ? err.message : undefined };
  }
}
