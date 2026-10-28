import crypto from 'crypto';

// "Forgot password": a link that lets one account choose a new password within an hour.
// The code is signed and carries a fingerprint of the current password, so it works once:
// after the password changes, the fingerprint no longer matches and the link is dead.
//   <base64url {u: account id, e: expiry ms, p: fingerprint}>.<signature>

export const RESET_LIFETIME_MS = 60 * 60 * 1000;

const secret = () => process.env.JWT_SECRET ?? process.env.ENCRYPTION_KEY ?? '';
const sign = (body: string) => crypto.createHmac('sha256', secret()).update(`password-reset:${body}`).digest('base64url');
const fingerprint = (passwordHash: string | null) =>
  crypto.createHash('sha256').update(passwordHash ?? '').digest('base64url').slice(0, 16);

export function makeResetCode(userId: string, passwordHash: string | null, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ u: userId, e: now + RESET_LIFETIME_MS, p: fingerprint(passwordHash) })).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** The account id inside a well-signed, unexpired code, or null. Check the fingerprint with resetCodeMatches. */
export function readResetCode(code: string, now = Date.now()): { userId: string; fingerprint: string } | null {
  const [body, signature, ...rest] = code.split('.');
  if (!body || !signature || rest.length) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const { u, e, p } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { u?: unknown; e?: unknown; p?: unknown };
    if (typeof u !== 'string' || typeof e !== 'number' || typeof p !== 'string' || e <= now) return null;
    return { userId: u, fingerprint: p };
  } catch {
    return null;
  }
}

/** Whether the code was made for the account's current password (false once it has changed). */
export function resetCodeMatches(codeFingerprint: string, passwordHash: string | null): boolean {
  return codeFingerprint === fingerprint(passwordHash);
}
