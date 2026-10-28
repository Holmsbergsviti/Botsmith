import { describe, expect, it } from 'vitest';
import { sendInWaves } from './broadcasting';

describe('sendInWaves', () => {
  it('sends a wave at a time and paces the waves', async () => {
    const waits: number[] = [];
    let inFlight = 0;
    let most = 0;
    const results = await sendInWaves(
      Array.from({ length: 45 }, (_, i) => i),
      async () => {
        inFlight++;
        most = Math.max(most, inFlight);
        await Promise.resolve();
        inFlight--;
        return { ok: true };
      },
      { wave: 20, waveMs: 1000, wait: async (ms) => void waits.push(ms) },
    );
    expect(results).toHaveLength(45);
    expect(most).toBeLessThanOrEqual(20);
    // Three waves, two pauses between them
    expect(waits).toHaveLength(2);
    expect(waits.every((ms) => ms > 900 && ms <= 1000)).toBe(true);
  });

  it('retries rate-limited messages once after the wait Telegram asks for', async () => {
    const waits: number[] = [];
    const tries = new Map<number, number>();
    const results = await sendInWaves(
      [1, 2, 3],
      async (n) => {
        tries.set(n, (tries.get(n) ?? 0) + 1);
        return n === 2 && tries.get(n) === 1 ? { ok: false, errorCode: 429, retryAfter: 3 } : { ok: true };
      },
      { wait: async (ms) => void waits.push(ms) },
    );
    expect(results.map((r) => r.ok)).toEqual([true, true, true]);
    expect(waits).toEqual([3000]);
    expect(tries.get(2)).toBe(2);
  });

  it('keeps results in order and turns network errors into failures', async () => {
    const results = await sendInWaves(
      ['a', 'b', 'c'],
      async (x) => {
        if (x === 'b') throw new Error('network');
        return x === 'c' ? { ok: false, errorCode: 403 } : { ok: true };
      },
      { wait: async () => undefined },
    );
    expect(results).toEqual([{ ok: true }, { ok: false }, { ok: false, errorCode: 403 }]);
  });
});
