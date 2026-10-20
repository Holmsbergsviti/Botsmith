import crypto from 'crypto';

const LEGACY_ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;
const GCM_IV_LENGTH = 12;

function getKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) throw new Error('ENCRYPTION_KEY environment variable is not set');
  // Derive a 32-byte key from the env var
  return crypto.createHash('sha256').update(key).digest();
}

/**
 * Encrypts a secret (a bot token). AES-256-GCM also detects tampering: a changed stored value fails to
 * decrypt instead of turning into different text. Format: v2:<iv>:<tag>:<data>, all hex.
 */
export function encryptToken(raw: string): string {
  const iv = crypto.randomBytes(GCM_IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
  return `v2:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}

/** Reads both formats: v2 (GCM) and the older <iv>:<data> (CBC) of tokens stored before the upgrade. */
export function decryptToken(encrypted: string): string {
  const parts = encrypted.split(':');
  if (parts[0] === 'v2') {
    const [, ivHex, tagHex, dataHex] = parts;
    if (!ivHex || !tagHex || !dataHex) throw new Error('Invalid encrypted token format');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  }
  const [ivHex, encryptedHex] = parts;
  if (!ivHex || !encryptedHex) throw new Error('Invalid encrypted token format');
  const decipher = crypto.createDecipheriv(LEGACY_ALGORITHM, getKey(), Buffer.from(ivHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedHex, 'hex')), decipher.final()]).toString('utf8');
}

/** Test helper: the old CBC format, to prove tokens stored before the upgrade still open. */
export function encryptTokenLegacy(raw: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(LEGACY_ALGORITHM, getKey(), iv);
  return `${iv.toString('hex')}:${Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]).toString('hex')}`;
}

/** Short code the owner sends to their bot (/admin <code>) to receive alerts there. */
export function adminLinkCode(botId: string): string {
  const secret = process.env.JWT_SECRET ?? process.env.ENCRYPTION_KEY ?? '';
  return crypto.createHmac('sha256', secret).update(`admin:${botId}`).digest('hex').slice(0, 10);
}
