import { beforeAll, describe, expect, it } from 'vitest';
import { RESET_LIFETIME_MS, makeResetCode, readResetCode, resetCodeMatches } from './resetCode';

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret';
});

const NOW = Date.UTC(2026, 9, 28);

describe('password reset codes', () => {
  it('names the account and matches the password it was made for', () => {
    const code = makeResetCode('user1', 'hash-a', NOW);
    const read = readResetCode(code, NOW + 1000);
    expect(read?.userId).toBe('user1');
    expect(resetCodeMatches(read!.fingerprint, 'hash-a')).toBe(true);
  });

  it('stops working once the password has changed, so a link works once', () => {
    const read = readResetCode(makeResetCode('user1', 'hash-a', NOW), NOW);
    expect(resetCodeMatches(read!.fingerprint, 'hash-b')).toBe(false);
  });

  it('works for accounts without a password yet', () => {
    const read = readResetCode(makeResetCode('user1', null, NOW), NOW);
    expect(resetCodeMatches(read!.fingerprint, null)).toBe(true);
    expect(resetCodeMatches(read!.fingerprint, 'hash-a')).toBe(false);
  });

  it('expires after an hour', () => {
    const code = makeResetCode('user1', 'hash-a', NOW);
    expect(readResetCode(code, NOW + RESET_LIFETIME_MS - 1)).not.toBeNull();
    expect(readResetCode(code, NOW + RESET_LIFETIME_MS)).toBeNull();
  });

  it('refuses changed, forged and malformed codes', () => {
    const code = makeResetCode('user1', 'hash-a', NOW);
    const [body, sig] = code.split('.');
    const other = Buffer.from(JSON.stringify({ u: 'user2', e: NOW + RESET_LIFETIME_MS, p: 'x' })).toString('base64url');
    expect(readResetCode(`${other}.${sig}`, NOW)).toBeNull();
    expect(readResetCode(`${body}.${sig}x`, NOW)).toBeNull();
    expect(readResetCode('nonsense', NOW)).toBeNull();
    expect(readResetCode(`${code}.extra`, NOW)).toBeNull();
    process.env.JWT_SECRET = 'another-secret';
    expect(readResetCode(code, NOW)).toBeNull();
    process.env.JWT_SECRET = 'test-secret';
  });
});
