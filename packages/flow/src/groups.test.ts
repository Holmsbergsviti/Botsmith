import { describe, expect, it } from 'vitest';
import { defaultGroupSettings, filterViolation, readGroupSettings } from './groups';

describe('group filters', () => {
  const settings = readGroupSettings({ filters: { deleteLinks: true, deleteForwards: true, blockedWords: ['casino', 'free money'] } });

  it('fills missing settings from defaults', () => {
    expect(readGroupSettings(null)).toEqual(defaultGroupSettings);
    expect(settings.warnings.limit).toBe(3);
  });

  it('catches links, forwards and blocked words', () => {
    expect(filterViolation(settings, { text: 'join t.me/spam' })).toBe('link');
    expect(filterViolation(settings, { text: 'see example.com now' })).toBe('link');
    expect(filterViolation(settings, { text: 'hi', forwarded: true })).toBe('forward');
    expect(filterViolation(settings, { text: 'Best CASINO here' })).toBe('word');
    expect(filterViolation(settings, { text: 'get free money!' })).toBe('word');
    expect(filterViolation(settings, { text: 'casinos are banned' })).toBeNull();
    expect(filterViolation(settings, { text: 'hello everyone' })).toBeNull();
  });

  it('does nothing when filters are off', () => {
    expect(filterViolation(defaultGroupSettings, { text: 'https://x.com', forwarded: true })).toBeNull();
  });
});
