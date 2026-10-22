import { beforeAll, describe, expect, it } from 'vitest';
import { makeLinkCode, makeLoginCode, readLinkCode, readLoginCode } from './loginCode.js';

beforeAll(() => {
  process.env.JWT_SECRET = 'test-secret';
});

describe('Telegram login codes', () => {
  it('gives back the account the code was made for', () => {
    expect(readLoginCode(makeLoginCode('user-1'))).toBe('user-1');
  });
  it('stops working after five minutes', () => {
    const code = makeLoginCode('user-1', 1_000_000);
    expect(readLoginCode(code, 1_000_000 + 4 * 60_000)).toBe('user-1');
    expect(readLoginCode(code, 1_000_000 + 6 * 60_000)).toBeNull();
  });
  it('rejects a changed account, a changed signature and junk', () => {
    const [body, signature] = makeLoginCode('user-1').split('.');
    const other = Buffer.from(JSON.stringify({ u: 'user-2', e: Date.now() + 60_000 })).toString('base64url');
    expect(readLoginCode(`${other}.${signature}`)).toBeNull();
    expect(readLoginCode(`${body}.${signature}x`)).toBeNull();
    expect(readLoginCode('nonsense')).toBeNull();
    expect(readLoginCode('')).toBeNull();
  });
  it('is not accepted when signed with another secret', () => {
    const code = makeLoginCode('user-1');
    process.env.JWT_SECRET = 'another-secret';
    expect(readLoginCode(code)).toBeNull();
    process.env.JWT_SECRET = 'test-secret';
  });

  it('keeps login codes and account-link codes apart', () => {
    expect(readLinkCode(makeLinkCode('user-1'))).toBe('user-1');
    expect(readLoginCode(makeLinkCode('user-1'))).toBeNull();
    expect(readLinkCode(makeLoginCode('user-1'))).toBeNull();
  });
  it('lets a link code live for ten minutes', () => {
    const code = makeLinkCode('user-1', 1_000_000);
    expect(readLinkCode(code, 1_000_000 + 9 * 60_000)).toBe('user-1');
    expect(readLinkCode(code, 1_000_000 + 11 * 60_000)).toBeNull();
  });
  it('fits in a Telegram start parameter and rejects tampering', () => {
    const id = 'cmgq1x2yz0000abcd1234efgh';
    const code = makeLinkCode(id);
    expect(`link_${code}`.length).toBeLessThanOrEqual(64);
    expect(`link_${code}`).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readLinkCode(code)).toBe(id);
    expect(readLinkCode(code.replace(id, 'cmgq1x2yz0000abcd1234efgx'))).toBeNull();
    expect(readLinkCode(`${code}0`)).toBeNull();
    expect(readLinkCode('abc')).toBeNull();
  });
});
