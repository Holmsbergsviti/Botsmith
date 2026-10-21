import { describe, expect, it } from 'vitest';
import { idleAction, idleState } from './idle';

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.UTC(2026, 0, 1) + days * DAY);

describe('idleState', () => {
  it('is active, then warns a week before, then pauses after 30 days', () => {
    expect(idleState(at(0), at(22)).state).toBe('active');
    expect(idleState(at(0), at(23)).state).toBe('warn');
    expect(idleState(at(0), at(29.9)).state).toBe('warn');
    expect(idleState(at(0), at(30)).state).toBe('pause');
  });
});

describe('idleAction', () => {
  it('leaves a recently used bot alone', () => {
    expect(idleAction(at(0), null, at(10))).toEqual({ action: 'none' });
  });

  it('warns once, with the days left', () => {
    expect(idleAction(at(0), null, at(23.5))).toEqual({ action: 'warn', days: 7 });
    expect(idleAction(at(0), null, at(26.2))).toEqual({ action: 'warn', days: 4 });
    expect(idleAction(at(0), at(23.1), at(26))).toEqual({ action: 'none' });
  });

  it('pauses only after the owner had a full week since the warning', () => {
    expect(idleAction(at(0), at(23.1), at(30.05))).toEqual({ action: 'none' });
    expect(idleAction(at(0), at(23.1), at(30.2))).toEqual({ action: 'pause' });
  });

  it('gives a bot that was already idle for months a week of notice instead of pausing it at once', () => {
    expect(idleAction(at(0), null, at(120))).toEqual({ action: 'warn', days: 7 });
    expect(idleAction(at(0), at(120), at(126))).toEqual({ action: 'none' });
    expect(idleAction(at(0), at(120), at(127.1))).toEqual({ action: 'pause' });
  });

  it('forgets an old warning once the bot was used again, so the next idle spell warns again', () => {
    expect(idleAction(at(25), at(23.1), at(26))).toEqual({ action: 'forget' });
    expect(idleAction(at(25), at(23.1), at(49))).toEqual({ action: 'warn', days: 6 });
  });
});
