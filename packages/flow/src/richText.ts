// Bold, italic and the like in the texts people write in the builders. The text keeps a few plain markers, so it
// stays readable anywhere and an old text without them is unchanged:
//
//   **bold**  __italic__  ++underline++  ~~strikethrough~~  ||spoiler||  `code`  [words](https://link)
//
// A backslash before a marker character makes it plain (\** is two asterisks). The same reading is used to send the text
// to Telegram (as formatting entities, never as HTML, so what people answer can't break it), to show it in the test
// chat and to show it in the Mini App.

export type RichStyle = 'bold' | 'italic' | 'underline' | 'strike' | 'spoiler' | 'code' | 'link';

export interface RichRange {
  /** Positions in `text` (UTF-16 units, which is what Telegram counts too) */
  start: number;
  end: number;
  style: RichStyle;
  url?: string;
}

export interface Rich {
  /** The words, without the markers */
  text: string;
  ranges: RichRange[];
}

const PAIRS: { marker: string; style: Exclude<RichStyle, 'code' | 'link'> }[] = [
  { marker: '**', style: 'bold' },
  { marker: '__', style: 'italic' },
  { marker: '++', style: 'underline' },
  { marker: '~~', style: 'strike' },
  { marker: '||', style: 'spoiler' },
];
const ESCAPABLE = '*_+~|`[\\';
const LINK = /^\[([^\]\n]+)\]\(((?:https?:\/\/|tg:\/\/|mailto:)[^\s)]+)\)/;

/** Whether a text has any marker worth parsing, so plain texts skip the work */
export const hasRich = (source: string): boolean => /[*_+~|`[\\]/.test(source);

/** Makes a piece of text plain: markers in it stay as typed (for what people answer, which is put into a message) */
export const escapeRich = (value: string): string => value.replace(/[*_+~|`[\\]/g, (c) => `\\${c}`);

/** Reads the markers: the words without them, and which words are bold, italic and so on */
export function parseRich(source: string): Rich {
  const ranges: RichRange[] = [];
  let text = '';
  // Styles currently open, with where they began in `text`
  const open: { marker: string; style: RichStyle; start: number }[] = [];

  let i = 0;
  while (i < source.length) {
    const ch = source[i]!;

    if (ch === '\\' && i + 1 < source.length && ESCAPABLE.includes(source[i + 1]!)) {
      text += source[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      const end = source.indexOf('`', i + 1);
      if (end > i + 1 && !source.slice(i + 1, end).includes('\n')) {
        const start = text.length;
        text += source.slice(i + 1, end);
        ranges.push({ start, end: text.length, style: 'code' });
        i = end + 1;
        continue;
      }
    }

    if (ch === '[') {
      const m = LINK.exec(source.slice(i));
      if (m) {
        const inner = parseRich(m[1]!);
        const start = text.length;
        text += inner.text;
        for (const r of inner.ranges) ranges.push({ ...r, start: r.start + start, end: r.end + start });
        ranges.push({ start, end: text.length, style: 'link', url: m[2] });
        i += m[0].length;
        continue;
      }
    }

    const pair = PAIRS.find((p) => source.startsWith(p.marker, i));
    if (pair) {
      const openAt = open.findIndex((o) => o.marker === pair.marker);
      // Closes the style that is open, if it is the innermost one (styles nest, they do not cross)
      if (openAt !== -1 && openAt === open.length - 1) {
        const [begun] = open.splice(openAt, 1);
        if (text.length > begun!.start) ranges.push({ start: begun!.start, end: text.length, style: begun!.style });
        i += pair.marker.length;
        continue;
      }
      // Opens a style only if there is a later marker to close it; otherwise it is plain text
      if (openAt === -1 && closesLater(source, i + pair.marker.length, pair.marker)) {
        open.push({ marker: pair.marker, style: pair.style, start: text.length });
        i += pair.marker.length;
        continue;
      }
    }

    text += ch;
    i++;
  }

  // A style that never closed (a marker inside a code span, say) is plain text again: put its marker back
  for (let k = open.length - 1; k >= 0; k--) {
    const o = open[k]!;
    text = text.slice(0, o.start) + o.marker + text.slice(o.start);
    for (const r of ranges) {
      if (r.start >= o.start) r.start += o.marker.length;
      if (r.end > o.start || (r.end === o.start && r.start >= o.start)) r.end += o.marker.length;
    }
  }
  return { text, ranges: ranges.sort((a, b) => a.start - b.start || b.end - a.end) };
}

/** Whether `marker` shows up again later in `source` (not escaped, not just glued to another marker character) */
function closesLater(source: string, from: number, marker: string): boolean {
  for (let j = from; j < source.length; j++) {
    if (source[j] === '\\' && j + 1 < source.length) {
      j++;
      continue;
    }
    if (source.startsWith(marker, j) && j > from) return true;
  }
  return false;
}

/** The words without any markers (for a log, a notification, a preview line) */
export const stripRich = (source: string): string => (hasRich(source) ? parseRich(source).text : source);

/** What Telegram calls these (`entities` of sendMessage, `caption_entities` of sendPhoto) */
export interface TelegramEntity {
  type: 'bold' | 'italic' | 'underline' | 'strikethrough' | 'spoiler' | 'code' | 'text_link';
  offset: number;
  length: number;
  url?: string;
}

const TELEGRAM_TYPE: Record<RichStyle, TelegramEntity['type']> = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strike: 'strikethrough',
  spoiler: 'spoiler',
  code: 'code',
  link: 'text_link',
};

export function telegramEntities(rich: Rich): TelegramEntity[] {
  return rich.ranges.map((r) => ({ type: TELEGRAM_TYPE[r.style], offset: r.start, length: r.end - r.start, ...(r.url ? { url: r.url } : null) }));
}
