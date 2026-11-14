import { afterEach, describe, expect, it, vi } from 'vitest';
import { claimOneTap, tappedMarkup } from './oneTap';

const TOKEN = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';
const keyboard = [
  [{ text: '⚔️ Attack', callback_data: 'b:fight:attack' }, { text: '🏃 Flee', callback_data: 'b:fight:flee' }],
  [{ text: '📱 Tips', web_app: { url: 'https://app.example' } }],
];

describe('one-tap buttons', () => {
  it('leave the choice and the links', () => {
    expect(tappedMarkup(keyboard, 'b:fight:flee')).toEqual({
      inline_keyboard: [[{ text: '✓ 🏃 Flee', callback_data: 'x' }], [{ text: '📱 Tips', web_app: { url: 'https://app.example' } }]],
    });
    expect(tappedMarkup(keyboard, 'b:other:x')).toBeNull();
    expect(tappedMarkup(undefined, 'b:fight:flee')).toBeNull();
  });

  afterEach(() => vi.unstubAllGlobals());
  const telegram = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => body })));

  it('let the first tap through and stop a second one', async () => {
    const message = { message_id: 7, reply_markup: { inline_keyboard: keyboard } };
    telegram({ ok: true, result: true });
    expect(await claimOneTap(TOKEN, 1, message, 'b:fight:attack')).toBe(true);
    telegram({ ok: false, description: 'Bad Request: message is not modified' });
    expect(await claimOneTap(TOKEN, 1, message, 'b:fight:attack')).toBe(false);
    // The message already shows the ✓ button
    expect(await claimOneTap(TOKEN, 1, { message_id: 7, reply_markup: { inline_keyboard: [[{ text: '✓ Attack', callback_data: 'x' }]] } }, 'b:fight:attack')).toBe(false);
  });

  it('never stall a game when Telegram cannot edit the message', async () => {
    telegram({ ok: false, description: "Bad Request: message can't be edited" });
    expect(await claimOneTap(TOKEN, 1, { message_id: 7, reply_markup: { inline_keyboard: keyboard } }, 'b:fight:attack')).toBe(true);
  });
});
