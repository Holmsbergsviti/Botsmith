import crypto from 'crypto';

// "Continue with Telegram" on the website: the Botsmith bot sends the person a link that holds a
// short-lived code proving which Telegram account asked. It carries no session itself; the website
// swaps it for a normal sign-in.

// The same kind of code also links a Telegram account to an existing Botsmith account; the two
// kinds are signed apart, so one can never be used as the other.

const secret = () => process.env.JWT_SECRET ?? process.env.ENCRYPTION_KEY ?? '';
const sign = (purpose: string, body: string) => crypto.createHmac('sha256', secret()).update(`${purpose}:${body}`).digest('base64url');

function make(purpose: string, lifetimeMs: number, userId: string, now: number): string {
  const body = Buffer.from(JSON.stringify({ u: userId, e: now + lifetimeMs })).toString('base64url');
  return `${body}.${sign(purpose, body)}`;
}

export const makeLoginCode = (userId: string, now = Date.now()) => make('telegram-login', 5 * 60_000, userId, now);
/** The account the code was made for, or null when it is forged, expired or malformed. */
export const readLoginCode = (code: string, now = Date.now()) => read('telegram-login', code, now);

/**
 * Made for the person who is signed in on the website; the Botsmith bot reads it when they tap the
 * link there. It travels in a t.me "start" parameter, which allows 64 letters, digits, _ and - at
 * most (including the "link_" in front), so it is compact: account id, expiry, a 20-letter signature.
 */
export function makeLinkCode(userId: string, now = Date.now()): string {
  const body = `${userId}_${(now + 10 * 60_000).toString(36)}`;
  return `${body}_${sign('telegram-link', body).slice(0, 20)}`;
}

export function readLinkCode(code: string, now = Date.now()): string | null {
  const cut = code.lastIndexOf('_');
  if (cut < 1) return null;
  const body = code.slice(0, cut);
  const expected = Buffer.from(sign('telegram-link', body).slice(0, 20));
  const given = Buffer.from(code.slice(cut + 1));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  const split = body.lastIndexOf('_');
  const expires = parseInt(body.slice(split + 1), 36);
  return split > 0 && expires > now ? body.slice(0, split) : null;
}

function read(purpose: string, code: string, now: number): string | null {
  const [body, signature, ...rest] = code.split('.');
  if (!body || !signature || rest.length) return null;
  const expected = Buffer.from(sign(purpose, body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const { u, e } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { u?: unknown; e?: unknown };
    return typeof u === 'string' && typeof e === 'number' && e > now ? u : null;
  } catch {
    return null;
  }
}
