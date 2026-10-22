import { describe, expect, it } from 'vitest';
import { nextPath } from './guest';

describe('nextPath', () => {
  it('accepts a path inside Botsmith, with its query', () => {
    expect(nextPath({ next: '/bots/abc?publish=1' })).toBe('/bots/abc?publish=1');
  });

  it('ignores anything that could send the person to another site, or is not a path', () => {
    expect(nextPath({ next: 'https://evil.example' })).toBeUndefined();
    expect(nextPath({ next: '//evil.example' })).toBeUndefined();
    expect(nextPath({ next: 'bots/abc' })).toBeUndefined();
    expect(nextPath({ next: 5 })).toBeUndefined();
    expect(nextPath({})).toBeUndefined();
    expect(nextPath(null)).toBeUndefined();
  });
});
