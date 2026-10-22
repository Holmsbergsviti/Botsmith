import type { AppBlockType } from '@hob/flow';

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
};

export const partsOf = (type: AppBlockType): PartInfo[] => BLOCK_PARTS[type] ?? [];
export const partInfo = (type: AppBlockType, key: string): PartInfo | undefined => partsOf(type).find((p) => p.key === key);
