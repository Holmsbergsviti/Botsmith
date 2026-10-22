import { describe, expect, it } from 'vitest';
import { linkTarget, splitLinks } from './links';

describe('linkTarget', () => {
  it('follows web addresses, with or without the https://', () => {
    expect(linkTarget('https://example.com/a')).toEqual({ kind: 'web', href: 'https://example.com/a' });
    expect(linkTarget('http://example.com')).toEqual({ kind: 'web', href: 'http://example.com' });
    expect(linkTarget(' t.me/my_bot ')).toEqual({ kind: 'web', href: 'https://t.me/my_bot' });
    expect(linkTarget('localhost:3000/x')).toEqual({ kind: 'web', href: 'https://localhost:3000/x' });
  });
  it('cannot follow addresses that only work on a phone', () => {
    expect(linkTarget('tg://resolve?domain=bot')).toEqual({ kind: 'other', scheme: 'tg' });
    expect(linkTarget('mailto:a@b.co')).toEqual({ kind: 'other', scheme: 'mailto' });
    expect(linkTarget('javascript:alert(1)')).toEqual({ kind: 'other', scheme: 'javascript' });
  });
});

describe('splitLinks', () => {
  it('leaves text without addresses alone', () => {
    expect(splitLinks('Hello there')).toEqual([{ text: 'Hello there' }]);
  });
  it('finds addresses and leaves the punctuation after them out', () => {
    expect(splitLinks('See https://example.com/menu, then (https://t.me/bot).')).toEqual([
      { text: 'See ' },
      { text: 'https://example.com/menu', href: 'https://example.com/menu' },
      { text: ', then (' },
      { text: 'https://t.me/bot', href: 'https://t.me/bot' },
      { text: ').' },
    ]);
  });
  it('keeps every character of the message', () => {
    const text = 'a https://x.io/p?q=1&r=2 b\nhttps://y.io';
    expect(splitLinks(text).map((p) => p.text).join('')).toBe(text);
  });
});
