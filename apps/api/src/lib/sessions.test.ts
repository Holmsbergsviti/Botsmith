import { describe, expect, it } from 'vitest';
import { sessionIsValid } from './sessions';

describe('sessionIsValid', () => {
  it('accepts tokens when nothing was revoked', () => {
    expect(sessionIsValid({ exists: true, validAfter: 0 }, 1_000)).toBe(true);
  });
  it('refuses tokens made before the cut-off and keeps newer ones', () => {
    const state = { exists: true, validAfter: 5_000_000 };
    expect(sessionIsValid(state, 4_999)).toBe(false);
    expect(sessionIsValid(state, 5_000)).toBe(true);
    expect(sessionIsValid(state, 5_001)).toBe(true);
  });
  it('refuses tokens of accounts that are gone', () => {
    expect(sessionIsValid({ exists: false, validAfter: 0 }, 9_999_999_999)).toBe(false);
  });
});
