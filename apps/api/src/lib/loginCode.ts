import crypto from 'crypto';

// "Continue with Telegram" on the website: the Botsmith bot sends the person a link that holds a
// short-lived code proving which Telegram account asked. It carries no session itself; the website
// swaps it for a normal sign-in.

const LIFETIME_MS = 5 * 60 * 1000;

const secret = () => process.env.JWT_SECRET ?? process.env.ENCRYPTION_KEY ?? '';
const sign = (body: string) => crypto.createHmac('sha256', secret()).update(`telegram-login:${body}`).digest('base64url');

export function makeLoginCode(userId: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ u: userId, e: now + LIFETIME_MS })).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** The account the code was made for, or null when it is forged, expired or malformed. */
export function readLoginCode(code: string, now = Date.now()): string | null {
  const [body, signature, ...rest] = code.split('.');
  if (!body || !signature || rest.length) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const { u, e } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { u?: unknown; e?: unknown };
    return typeof u === 'string' && typeof e === 'number' && e > now ? u : null;
  } catch {
    return null;
  }
}
