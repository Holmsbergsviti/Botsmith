import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAutosaver } from './useAutosave';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createAutosaver', () => {
  it('saves once, a few seconds after the last change', async () => {
    const save = vi.fn(async () => true);
    const saver = createAutosaver(save, 3000);
    saver.schedule('a');
    await vi.advanceTimersByTimeAsync(2000);
    saver.schedule('b'); // another edit restarts the wait
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('does not save after it was cancelled', async () => {
    const save = vi.fn(async () => true);
    const saver = createAutosaver(save, 3000);
    saver.schedule('a');
    saver.cancel();
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).not.toHaveBeenCalled();
  });

  it('does not retry a failed save until the content changes', async () => {
    const save = vi.fn(async () => false);
    const saver = createAutosaver(save, 3000);
    saver.schedule('a');
    await vi.advanceTimersByTimeAsync(3000);
    expect(save).toHaveBeenCalledTimes(1);
    saver.schedule('a'); // same content again, for example after the failed save ended
    await vi.advanceTimersByTimeAsync(10_000);
    expect(save).toHaveBeenCalledTimes(1);
    saver.schedule('b');
    await vi.advanceTimersByTimeAsync(3000);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
