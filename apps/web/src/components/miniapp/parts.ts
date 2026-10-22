import { parseRowPart, type AppBlock, type AppBlockType } from '@hob/flow';

// The parts of a block that can be styled on their own: click one in the preview, or choose it in the inspector.
// `kind` decides which controls it gets: text (type and colours, with an icon), button (the same, as a button),
// picture (corners, border and shadow) or box (a coloured area).

export type PartKind = 'text' | 'button' | 'picture' | 'box';
export interface PartInfo {
  key: string;
  /** English; shown through t() */
  label: string;
  kind: PartKind;
}

export const BLOCK_PARTS: Partial<Record<AppBlockType, PartInfo[]>> = {
  header: [
    { key: 'photo', label: 'Round picture', kind: 'picture' },
    { key: 'title', label: 'Title', kind: 'text' },
    { key: 'subtitle', label: 'Subtitle', kind: 'text' },
  ],
  text: [{ key: 'text', label: 'Text', kind: 'text' }],
  image: [
    { key: 'picture', label: 'Picture', kind: 'picture' },
    { key: 'caption', label: 'Caption', kind: 'text' },
  ],
  button: [{ key: 'button', label: 'Button', kind: 'button' }],
  product: [
    { key: 'image', label: 'Picture', kind: 'picture' },
    { key: 'title', label: 'Title', kind: 'text' },
    { key: 'description', label: 'Description', kind: 'text' },
    { key: 'buy', label: 'Buy button', kind: 'button' },
  ],
  form: [{ key: 'submit', label: 'Send button', kind: 'button' }],
  progress: [
    { key: 'label', label: 'Label', kind: 'text' },
    { key: 'numbers', label: 'Numbers', kind: 'text' },
  ],
  leaderboard: [{ key: 'title', label: 'Title', kind: 'text' }],
  faq: [{ key: 'title', label: 'Title', kind: 'text' }],
  countdown: [
    { key: 'label', label: 'Label', kind: 'text' },
    { key: 'clock', label: 'Clock tiles', kind: 'box' },
    { key: 'done', label: 'Message when time is up', kind: 'text' },
  ],
  video: [{ key: 'caption', label: 'Caption', kind: 'text' }],
  list: [{ key: 'title', label: 'Title', kind: 'text' }],
  reviews: [{ key: 'title', label: 'Title', kind: 'text' }],
  mylist: [
    { key: 'title', label: 'Title', kind: 'text' },
    { key: 'add', label: 'Add button', kind: 'button' },
  ],
  rows: [{ key: 'title', label: 'Title', kind: 'text' }],
  booking: [
    { key: 'title', label: 'Title', kind: 'text' },
    { key: 'chip', label: 'Service, day and time buttons', kind: 'button' },
    { key: 'submit', label: 'Book button', kind: 'button' },
    { key: 'after', label: 'Button after booking', kind: 'button' },
  ],
  contact: [
    { key: 'phone', label: 'Phone', kind: 'text' },
    { key: 'email', label: 'Email', kind: 'text' },
    { key: 'address', label: 'Address', kind: 'text' },
    { key: 'hours', label: 'Opening hours', kind: 'text' },
  ],
};

/** A list of rows inside a block: each row has the same few parts, styled one row at a time or all at once */
export interface RowGroup {
  /** The block's field that holds the rows */
  array: 'items' | 'rows' | 'fields' | 'images';
  /** English name of one row, shown through t() */
  noun: string;
  parts: PartInfo[];
}

export const BLOCK_ROWS: Partial<Record<AppBlockType, RowGroup>> = {
  faq: {
    array: 'items',
    noun: 'Question',
    parts: [
      { key: 'card', label: 'Background card', kind: 'box' },
      { key: 'q', label: 'Question', kind: 'text' },
      { key: 'a', label: 'Answer', kind: 'text' },
    ],
  },
  list: {
    array: 'items',
    noun: 'Point',
    parts: [
      { key: 'emoji', label: 'Emoji', kind: 'text' },
      { key: 'title', label: 'Title', kind: 'text' },
      { key: 'text', label: 'Text', kind: 'text' },
    ],
  },
  reviews: {
    array: 'items',
    noun: 'Review',
    parts: [
      { key: 'card', label: 'Background card', kind: 'box' },
      { key: 'stars', label: 'Stars', kind: 'text' },
      { key: 'text', label: 'What they said', kind: 'text' },
      { key: 'name', label: 'Name', kind: 'text' },
    ],
  },
  rows: {
    array: 'rows',
    noun: 'Row',
    parts: [
      { key: 'label', label: 'Left side', kind: 'text' },
      { key: 'value', label: 'Right side', kind: 'text' },
    ],
  },
  form: {
    array: 'fields',
    noun: 'Field',
    parts: [
      { key: 'label', label: 'Label', kind: 'text' },
      { key: 'input', label: 'Input box', kind: 'box' },
    ],
  },
  gallery: {
    array: 'images',
    noun: 'Picture',
    parts: [
      { key: 'picture', label: 'Picture', kind: 'picture' },
      { key: 'caption', label: 'Caption', kind: 'text' },
    ],
  },
};

export const partsOf = (type: AppBlockType): PartInfo[] => BLOCK_PARTS[type] ?? [];
/** The rows of a block with the parts its owner added: the extra fields of a list or price list are parts of every point or row */
export function rowGroupOf(block: AppBlock): RowGroup | undefined {
  const group = BLOCK_ROWS[block.type];
  if (!group || (block.type !== 'list' && block.type !== 'rows') || !block.fields?.length) return group;
  return { ...group, parts: [...group.parts, ...block.fields.map((f) => ({ key: f.key, label: f.label, kind: 'text' as const }))] };
}

/** What a style key is about: a part of a block, or a field of one row (or of every row) */
export interface PartTarget extends PartInfo {
  row?: { array: string; index?: number; noun: string };
}

export function partInfo(block: AppBlock, key: string): PartTarget | undefined {
  const plain = partsOf(block.type).find((p) => p.key === key);
  if (plain) return plain;
  const group = rowGroupOf(block);
  const parsed = parseRowPart(key);
  const part = group && parsed && parsed.array === group.array ? group.parts.find((p) => p.key === parsed.field) : undefined;
  return group && parsed && part ? { ...part, key, row: { array: group.array, index: parsed.index, noun: group.noun } } : undefined;
}

/**
 * Whether clicking a block in the preview should pick one of its parts. A block with a single part (a text, a
 * button, a video) is styled as a whole instead: clicking it opens the block, whose Look section has everything.
 */
export const hasPickableParts = (type: AppBlockType): boolean => partsOf(type).length > 1 || !!BLOCK_ROWS[type];
