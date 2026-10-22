import { describe, expect, it } from 'vitest';
import { launchedFromTelegram } from './telegramSdk';

describe('launchedFromTelegram', () => {
  it('is false when nothing is stored', () => {
    expect(launchedFromTelegram(null)).toBe(false);
    expect(launchedFromTelegram('')).toBe(false);
  });

  it("is false for the empty entry Telegram's script leaves in an ordinary browser", () => {
    expect(launchedFromTelegram('{}')).toBe(false);
  });

  it('is false for entries without Telegram data, or that cannot be read', () => {
    expect(launchedFromTelegram('{"tgWebAppVersion":"8.0"}')).toBe(false);
    expect(launchedFromTelegram('not json')).toBe(false);
    expect(launchedFromTelegram('null')).toBe(false);
  });

  it('is true when Telegram launched the page', () => {
    expect(launchedFromTelegram('{"tgWebAppData":"query_id=AAA&user=%7B%7D","tgWebAppVersion":"8.0"}')).toBe(true);
  });
});
