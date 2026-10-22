import { describe, expect, it } from 'vitest';
import { escapeRich, hasRich, parseRich, stripRich, telegramEntities } from './richText';

const ranges = (source: string) => parseRich(source).ranges.map((r) => [r.style, parseRich(source).text.slice(r.start, r.end)]);

describe('parseRich', () => {
  it('leaves a plain text alone', () => {
    expect(parseRich('Hello there, 2 * 3 = 6!')).toEqual({ text: 'Hello there, 2 * 3 = 6!', ranges: [] });
  });

  it('reads each style', () => {
    expect(ranges('**bold**')).toEqual([['bold', 'bold']]);
    expect(ranges('__italic__')).toEqual([['italic', 'italic']]);
    expect(ranges('++under++')).toEqual([['underline', 'under']]);
    expect(ranges('~~gone~~')).toEqual([['strike', 'gone']]);
    expect(ranges('||secret||')).toEqual([['spoiler', 'secret']]);
    expect(ranges('say `code` here')).toEqual([['code', 'code']]);
  });

  it('drops the markers from the words', () => {
    expect(parseRich('Hi **there** and __you__!').text).toBe('Hi there and you!');
  });

  it('puts the style on the right words', () => {
    const rich = parseRich('Hi **there** you');
    expect(rich.ranges).toEqual([{ start: 3, end: 8, style: 'bold' }]);
  });

  it('nests styles', () => {
    const rich = parseRich('**bold __both__ bold**');
    expect(rich.text).toBe('bold both bold');
    expect(rich.ranges).toEqual([
      { start: 0, end: 14, style: 'bold' },
      { start: 5, end: 9, style: 'italic' },
    ]);
  });

  it('reads a link, with styles inside its words', () => {
    const rich = parseRich('See [our **menu**](https://example.com/menu) now');
    expect(rich.text).toBe('See our menu now');
    expect(rich.ranges).toContainEqual({ start: 4, end: 12, style: 'link', url: 'https://example.com/menu' });
    expect(rich.ranges).toContainEqual({ start: 8, end: 12, style: 'bold' });
  });

  it('only links to web, Telegram and mail addresses', () => {
    expect(parseRich('[x](javascript:alert(1))').text).toBe('[x](javascript:alert(1))');
    expect(parseRich('[x](tg://resolve?domain=bot)').ranges).toHaveLength(1);
    expect(parseRich('[x](mailto:a@b.co)').ranges).toHaveLength(1);
  });

  it('keeps what is inside code as typed', () => {
    const rich = parseRich('`**not bold**`');
    expect(rich.text).toBe('**not bold**');
    expect(rich.ranges).toEqual([{ start: 0, end: 12, style: 'code' }]);
  });

  it('treats a marker with nothing to close it as plain text', () => {
    expect(parseRich('5 ** 2 is 25')).toEqual({ text: '5 ** 2 is 25', ranges: [] });
    expect(parseRich('a || b')).toEqual({ text: 'a || b', ranges: [] });
    expect(parseRich('lonely `tick')).toEqual({ text: 'lonely `tick', ranges: [] });
  });

  it('leaves an empty pair as typed', () => {
    expect(parseRich('****')).toEqual({ text: '****', ranges: [] });
  });

  it('makes a marker plain after a backslash', () => {
    expect(parseRich('\\**not bold\\**')).toEqual({ text: '**not bold**', ranges: [] });
    expect(parseRich('a \\\\ b').text).toBe('a \\ b');
  });

  it('puts a backslash that is not before a marker back as it is', () => {
    expect(parseRich('C:\\files').text).toBe('C:\\files');
  });

  it('does not cross styles: the one that cannot close stays plain', () => {
    const rich = parseRich('**a __b** c__');
    expect(rich.text).toBe('**a b** c');
    expect(rich.ranges).toEqual([{ start: 4, end: 9, style: 'italic' }]);
  });

  it('counts UTF-16 units, like Telegram, with emoji before the style', () => {
    const rich = parseRich('😀 **hi**');
    expect(rich.text).toBe('😀 hi');
    expect(rich.ranges).toEqual([{ start: 3, end: 5, style: 'bold' }]);
  });
});

describe('escapeRich', () => {
  it('makes what a person typed plain, so it cannot format the message it is put into', () => {
    const typed = '**hack** [x](https://evil.example) `a`';
    expect(parseRich(`Hello ${escapeRich(typed)}`)).toEqual({ text: `Hello ${typed}`, ranges: [] });
  });
});

describe('hasRich and stripRich', () => {
  it('notices a text that may have markers', () => {
    expect(hasRich('plain words, with punctuation!')).toBe(false);
    expect(hasRich('**x**')).toBe(true);
  });
  it('strips the markers for a log or a notification', () => {
    expect(stripRich('Hi **there**')).toBe('Hi there');
    expect(stripRich('Hi there')).toBe('Hi there');
  });
});

describe('telegramEntities', () => {
  it('names the styles the way Telegram does', () => {
    expect(telegramEntities(parseRich('**a** ~~b~~ [c](https://x.co)'))).toEqual([
      { type: 'bold', offset: 0, length: 1 },
      { type: 'strikethrough', offset: 2, length: 1 },
      { type: 'text_link', offset: 4, length: 1, url: 'https://x.co' },
    ]);
  });
});
