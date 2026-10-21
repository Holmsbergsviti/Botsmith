import { decryptToken } from './crypto.js';
import { tokenStatus, type TokenStatus } from './telegram.js';

// A revoked key makes Telegram stop delivering messages, so nothing inside Botsmith would ever
// notice. Instead the bot list and the bot page ask Telegram whether the key still works. The
// answer is remembered for a few minutes so opening pages doesn't ask Telegram every time.

const OK_FOR_MS = 5 * 60_000;
const REJECTED_FOR_MS = 60_000;

const seen = new Map<string, { at: number; status: TokenStatus }>();

interface CheckableBot {
  id: string;
  token: string;
  isDemo: boolean;
}

/** Ids of the bots whose key Telegram rejects. Draft bots have no key; unknown answers are not problems. */
export async function botsWithBadKey(
  bots: CheckableBot[],
  check: (token: string) => Promise<TokenStatus> = tokenStatus,
  now = Date.now(),
): Promise<Set<string>> {
  const bad = new Set<string>();
  await Promise.all(
    bots
      .filter((b) => !b.isDemo && b.token)
      .map(async (bot) => {
        let entry = seen.get(bot.id);
        const fresh = entry && now - entry.at < (entry.status === 'rejected' ? REJECTED_FOR_MS : OK_FOR_MS);
        if (!entry || !fresh) {
          let status: TokenStatus = 'unknown';
          try {
            status = await check(decryptToken(bot.token));
          } catch {
            // an unreadable key is reported as not checked, not as revoked
          }
          // An unknown answer keeps the last known one, so a Telegram hiccup doesn't hide or invent a problem
          entry = status === 'unknown' && entry ? { at: now, status: entry.status } : { at: now, status };
          seen.set(bot.id, entry);
        }
        if (entry.status === 'rejected') bad.add(bot.id);
      }),
  );
  return bad;
}

/** Forget what we knew, e.g. right after a new key was saved. */
export const forgetKeyStatus = (botId: string) => seen.delete(botId);
