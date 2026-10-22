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
});

describe('Telegram link codes', () => {
  const id = 'cmgk2x7q40000abcd1234efgh'; // the shape of an account id

  it('gives back the account the code was made for', () => {
    expect(readLinkCode(makeLinkCode(id))).toBe(id);
  });
  it('fits in the 64 characters Telegram allows for a start parameter, and in a button', () => {
    const code = makeLinkCode(id);
    expect(`link_${code}`.length).toBeLessThanOrEqual(64);
    expect(`lk:y:${code}`.length).toBeLessThanOrEqual(64);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('stops working after five minutes', () => {
    const code = makeLinkCode(id, 1_000_000_000);
    expect(readLinkCode(code, 1_000_000_000 + 4 * 60_000)).toBe(id);
    expect(readLinkCode(code, 1_000_000_000 + 6 * 60_000)).toBeNull();
  });
  it('rejects another account, a changed expiry, a changed signature and junk', () => {
    const [user, expiry, ...sig] = makeLinkCode(id).split('_');
    const signature = sig.join('_');
    expect(readLinkCode(`cmgk2x7q40000zzzz1234efgh_${expiry}_${signature}`)).toBeNull();
    expect(readLinkCode(`${user}_${(parseInt(expiry!, 36) + 600).toString(36)}_${signature}`)).toBeNull();
    expect(readLinkCode(`${user}_${expiry}_${'A'.repeat(16)}`)).toBeNull();
    expect(readLinkCode(`${user}_${expiry}_${signature}x`)).toBeNull();
    expect(readLinkCode('nonsense')).toBeNull();
    expect(readLinkCode('')).toBeNull();
  });
  it('is not a sign-in code, and a sign-in code is not a link code', () => {
    expect(readLoginCode(makeLinkCode(id))).toBeNull();
    expect(readLinkCode(makeLoginCode(id))).toBeNull();
  });
  it('is not accepted when signed with another secret', () => {
    const code = makeLinkCode(id);
    process.env.JWT_SECRET = 'another-secret';
    expect(readLinkCode(code)).toBeNull();
    process.env.JWT_SECRET = 'test-secret';
  });
});
