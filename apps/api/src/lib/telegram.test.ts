import { describe, expect, it } from 'vitest';
import { botUrl, isBotToken, sendFlowMessage } from './telegram.js';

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

describe('sendFlowMessage', () => {
  const token = '123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw';
  const sent = async (msg: Parameters<typeof sendFlowMessage>[2]) => {
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: { body: string }) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return { json: async () => ({ ok: true }) };
    }) as never;
    try {
      await sendFlowMessage(token, 1, msg);
    } finally {
      globalThis.fetch = real;
    }
    return calls;
  };

  it('sends a plain text as it is, with no formatting', async () => {
    const [call] = await sent({ text: 'Hi **there**' });
    expect(call!.body).toMatchObject({ text: 'Hi **there**' });
    expect(call!.body).not.toHaveProperty('entities');
  });

  it('sends a rich text as words plus formatting entities', async () => {
    const [call] = await sent({ text: 'Hi **there** [menu](https://x.co)', rich: true });
    expect(call!.url).toContain('/sendMessage');
    expect(call!.body.text).toBe('Hi there menu');
    expect(call!.body.entities).toEqual([
      { type: 'bold', offset: 3, length: 5 },
      { type: 'text_link', offset: 9, length: 4, url: 'https://x.co' },
    ]);
  });

  it('puts the formatting on a picture caption', async () => {
    const [call] = await sent({ text: '**Sale**', rich: true, imageUrl: 'https://x.co/a.jpg' });
    expect(call!.url).toContain('/sendPhoto');
    expect(call!.body).toMatchObject({ caption: 'Sale', caption_entities: [{ type: 'bold', offset: 0, length: 4 }] });
  });

  it('sends a rich text with nothing styled as plain', async () => {
    const [call] = await sent({ text: 'Just words', rich: true });
    expect(call!.body.text).toBe('Just words');
    expect(call!.body).not.toHaveProperty('entities');
  });
});
