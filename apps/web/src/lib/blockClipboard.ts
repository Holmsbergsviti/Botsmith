import { appBlockSchema, type AppBlock } from '@hob/flow';

// Copied Mini App blocks wait here, in the browser, so they can be pasted on another page or into another app.

const KEY = 'hob-app-blocks';
const MAX_COPIED = 30;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const browserStore = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function copyToClipboard(blocks: AppBlock[], store: Store | null = browserStore()): void {
  try {
    store?.setItem(KEY, JSON.stringify(blocks.slice(0, MAX_COPIED)));
  } catch {
    /* no room, or storage is off: the copy is simply not kept */
  }
}

/** The blocks that were copied, checked again: anything that is not a valid block is left out */
export function readClipboard(store: Store | null = browserStore()): AppBlock[] {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, MAX_COPIED).flatMap((item) => {
      const parsed = appBlockSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}
