import { describe, expect, it } from 'vitest';
import { botUrl, isBotToken } from './telegram.js';

describe('Telegram addresses', () => {
  const token = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';

  it('builds the Bot API address for a real-looking token', () => {
    expect(isBotToken(token)).toBe(true);
    expect(botUrl(token, 'getMe')).toBe(`https://api.telegram.org/bot${token}/getMe`);
  });

  it('refuses tokens that could change the path or host', () => {
    for (const bad of [
      '123:abc/../../evil',
      '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/../x',
      '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw?x=1',
      '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw#frag',
      '@evil.example.com/',
      '',
    ]) {
      expect(isBotToken(bad)).toBe(false);
      expect(() => botUrl(bad, 'getMe')).toThrow();
    }
  });

  it('refuses odd method names', () => {
    expect(() => botUrl(token, '../getMe')).toThrow();
  });
});
