import { describe, expect, it } from 'vitest';
import { decodePrompt, encodePrompt } from './lists';

describe('prompts', () => {
  it('round-trips what the person was asked for', () => {
    expect(decodePrompt(encodePrompt({ mode: 'add', nodeId: 'show' }, 1000), 2000)).toEqual({ mode: 'add', nodeId: 'show' });
    expect(decodePrompt(encodePrompt({ mode: 'edit', itemId: 'a1' }, 1000), 2000)).toEqual({ mode: 'edit', itemId: 'a1' });
  });

  it('forgets a question after ten minutes, and ignores junk', () => {
    expect(decodePrompt(encodePrompt({ mode: 'add', nodeId: 'show' }, 0), 11 * 60_000)).toBeNull();
    expect(decodePrompt(undefined)).toBeNull();
    expect(decodePrompt('nonsense')).toBeNull();
  });
});
