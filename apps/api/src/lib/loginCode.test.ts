import { beforeAll, describe, expect, it } from 'vitest';
import { makeLoginCode, readLoginCode } from './loginCode.js';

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
