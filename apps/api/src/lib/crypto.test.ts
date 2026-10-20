import { beforeAll, describe, expect, it } from 'vitest';
import { decryptToken, encryptToken, encryptTokenLegacy } from './crypto';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'test-key-for-unit-tests-only-0123456789';
});

describe('token encryption', () => {
  const token = '123456789:AAFakeTokenForTestsOnly_abcdefghijklmnop';

  it('round-trips and never stores the plain text', () => {
    const stored = encryptToken(token);
    expect(stored.startsWith('v2:')).toBe(true);
    expect(stored).not.toContain(token);
    expect(decryptToken(stored)).toBe(token);
  });

  it('gives a different result each time', () => {
    expect(encryptToken(token)).not.toBe(encryptToken(token));
  });

  it('still opens tokens stored in the older format', () => {
    expect(decryptToken(encryptTokenLegacy(token))).toBe(token);
  });

  it('refuses a stored value that was changed', () => {
    const [v, iv, tag, data] = encryptToken(token).split(':');
    const flipped = (data!.slice(0, 1) === 'a' ? 'b' : 'a') + data!.slice(1);
    expect(() => decryptToken([v, iv, tag, flipped].join(':'))).toThrow();
  });
});
