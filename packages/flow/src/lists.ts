// Personal lists: what a person saves in a bot with a "Save to list" block (films to watch, wishes,
// notes) and manages from the "Show list" block. These pieces are shared by the live bot and the test
// chat, so the test shows exactly what people will see.
//
// Buttons carry the item's id, so the callback data stays short:
//   ls:t:<item>  tick / untick      ls:d:<item>  remove
//   ls:u:<item>  move up            ls:e:<item>  edit text (the next message is the new text)
//   ls:a:<block> add (the next message is the new item); <block> is the Show list block's id

export interface ListButton {
  label: string;
  data: string;
  /** Buttons with the same row number sit on one line */
  row: number;
}

export interface ListMessage {
  text: string;
  buttons: ListButton[];
  keyboard: 'inline';
}

export const MAX_ITEMS = 100;
export const MAX_TEXT = 500;
/** How many items one message shows; Telegram limits a message's buttons and length */
export const SHOWN = 10;

export const LIST_DEFAULTS = {
  title: 'Your list',
  empty: 'Nothing here yet. Tap ➕ to add something.',
  add: 'What do you want to add? Send it as a message.',
  edit: 'Send the new text for this item.',
};

export interface ListItemView {
  id: string;
  text: string;
  done: boolean;
}

export interface ShowOptions {
  nodeId: string;
  title?: string;
  emptyText?: string;
}

/** The message that shows a list, with a row of buttons under it for each item and ➕ at the end. */
export function renderList(items: ListItemView[], total: number, options: ShowOptions): ListMessage {
  const lines = items.map((item, i) => `${i + 1}. ${item.done ? '✅' : '▫️'} ${item.text}`);
  const head = options.title?.trim() || LIST_DEFAULTS.title;
  const body = lines.length ? lines.join('\n') : options.emptyText?.trim() || LIST_DEFAULTS.empty;
  const more = total > items.length ? `\n\n… ${total - items.length}` : '';
  const buttons: ListButton[] = items.flatMap((item, i) => {
    const n = i + 1;
    const row: ListButton[] = [
      { label: `${item.done ? '↩️' : '✅'} ${n}`, data: `ls:t:${item.id}`, row: n },
      { label: `✏️ ${n}`, data: `ls:e:${item.id}`, row: n },
      { label: `🗑 ${n}`, data: `ls:d:${item.id}`, row: n },
    ];
    if (i > 0) row.push({ label: `⬆️ ${n}`, data: `ls:u:${item.id}`, row: n });
    return row;
  });
  buttons.push({ label: '➕', data: `ls:a:${options.nodeId}`, row: 0 });
  return { text: `${head}\n\n${body}${more}`, buttons, keyboard: 'inline' };
}


export const cleanText = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
