import { beforeAll, describe, expect, it } from 'vitest';
import { encryptToken } from './crypto';
import { botsWithBadKey } from './tokenHealth';
import type { TokenStatus } from './telegram';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'test-key-for-unit-tests-only-0123456789';
});

const bot = (id: string, isDemo = false) => ({ id, token: encryptToken('123456789:AAFakeTokenForTestsOnly_abcdefghijklmnop'), isDemo });
const answers = (...statuses: TokenStatus[]) => {
  let calls = 0;
  return { check: async () => statuses[Math.min(calls++, statuses.length - 1)]!, calls: () => calls };
};

describe('botsWithBadKey', () => {
  it('flags only keys Telegram rejects, and skips drafts', async () => {
    const rejected = answers('rejected');
    expect([...(await botsWithBadKey([bot('a1')], rejected.check, 0))]).toEqual(['a1']);
    const none = answers('ok');
    expect((await botsWithBadKey([bot('a2'), bot('a3', true)], none.check, 0)).size).toBe(0);
    expect(none.calls()).toBe(1);
  });

  it('remembers an answer for a few minutes instead of asking Telegram again', async () => {
    const a = answers('ok');
    await botsWithBadKey([bot('b1')], a.check, 0);
    await botsWithBadKey([bot('b1')], a.check, 60_000);
    expect(a.calls()).toBe(1);
    await botsWithBadKey([bot('b1')], a.check, 6 * 60_000);
    expect(a.calls()).toBe(2);
  });

  it('notices a key that was revoked after it was last fine', async () => {
    const a = answers('ok', 'rejected');
    expect((await botsWithBadKey([bot('c1')], a.check, 0)).size).toBe(0);
    expect([...(await botsWithBadKey([bot('c1')], a.check, 6 * 60_000))]).toEqual(['c1']);
  });

  it('does not raise a false alarm when Telegram cannot be reached', async () => {
    const down = answers('unknown');
    expect((await botsWithBadKey([bot('d1')], down.check, 0)).size).toBe(0);
    const flaky = answers('rejected', 'unknown');
    await botsWithBadKey([bot('d2')], flaky.check, 0);
    // the last real answer stays while Telegram is unreachable
    expect([...(await botsWithBadKey([bot('d2')], flaky.check, 2 * 60_000))]).toEqual(['d2']);
  });
});
