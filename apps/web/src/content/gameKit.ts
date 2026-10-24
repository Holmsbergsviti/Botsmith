import type { FlowNode, MiniApp } from '@hob/flow';

// The pieces the game templates are made of: small builders for chat blocks and Mini App blocks, and `tr`, which
// writes each text once in English and Russian and also builds the Russian list the site reads (LARP_RU).
//
// This file imports nothing from the rest of the site, so the template lists can import it without a cycle.

export const LARP_RU: Record<string, string> = {};
/** An English text and its Russian: remembers the pair and returns the English. The same English may not be given two Russians. */
export const tr = (en: string, ru: string): string => {
  const known = LARP_RU[en];
  if (known !== undefined && known !== ru) throw new Error(`"${en}" has two translations: "${known}" and "${ru}"`);
  LARP_RU[en] = ru;
  return en;
};
export type Pair = readonly [en: string, ru: string];
export const t = ([en, ru]: Pair): string => tr(en, ru);

export const LARP_CATEGORY = tr('Games & LARP', 'Игры и ролёвки');

// ---- Small builders, so each template reads like its script ----

export interface Btn {
  id: string;
  label: Pair;
  next?: string;
  /** Opens the bot's Mini App */
  app?: boolean;
}
/** A message. `image` shows a picture with it; `keyboard` puts the buttons on the phone's keyboard, where they stay */
export const m = (id: string, text: Pair, buttons?: Btn[], next?: string, opts: { image?: string; keyboard?: boolean } = {}): FlowNode => ({
  id,
  type: 'message',
  text: t(text),
  ...(opts.image ? { imageUrl: opts.image } : null),
  ...(opts.keyboard ? { buttonStyle: 'keyboard' as const } : null),
  ...(buttons ? { buttons: buttons.map((b) => (b.app ? { id: b.id, label: t(b.label), openOwnApp: true } : { id: b.id, label: t(b.label), next: b.next })) } : null),
  ...(next ? { next } : null),
});
export const q = (id: string, text: Pair, variable: string, inputType: 'text' | 'number' | 'phone', next: string): FlowNode => ({ id, type: 'question', text: t(text), variable, inputType, next });
export const start = (trigger: string, description: Pair, next: string, id = 'start'): FlowNode => ({ id, type: 'start', trigger, description: t(description), next });
/** Rolls `count` dice with `sides` sides into `variable`. Without a text it rolls silently. */
export const dice = (id: string, count: number, sides: number, variable: string, text: Pair | null, next?: string, bonus?: number): FlowNode => ({
  id,
  type: 'dice',
  count,
  sides,
  variable,
  ...(text ? { text: t(text) } : null),
  ...(bonus ? { bonus } : null),
  ...(next ? { next } : null),
});
type Limit = number | string;
/** Sets a saved value, or adds to it or subtracts from it (within `min` and `max`, which may be saved values like "{{maxhp}}") */
export const setv = (id: string, variable: string, mode: 'set' | 'add' | 'subtract', value: string, next?: string, text?: Pair, limits: { min?: Limit; max?: Limit } = {}): FlowNode => ({
  id,
  type: 'setvar',
  variable,
  mode,
  value,
  ...limits,
  ...(text ? { text: t(text) } : null),
  ...(next ? { next } : null),
});
/** Gives the person a tag (for messaging a group of players) */
export const tag = (id: string, add: string[], next: string): FlowNode => ({ id, type: 'tag', add, next });
/** Saves a line to the person's own list */
export const listAdd = (id: string, listName: Pair, entry: Pair, success: Pair, next: string): FlowNode => ({ id, type: 'listAdd', list: t(listName), text: t(entry), successText: t(success), next });
/** Shows the person's own list */
export const listShow = (id: string, listName: Pair, title: Pair, empty: Pair, next?: string): FlowNode => ({ id, type: 'listShow', list: t(listName), title: t(title), emptyText: t(empty), ...(next ? { next } : null) });
export const form = (id: string, formName: Pair, fields: string[], next: string): FlowNode => ({ id, type: 'form', formName: t(formName), fields, next });
export const notify = (id: string, text: Pair, next: string): FlowNode => ({ id, type: 'notify', text: t(text), next });
export const when = (id: string, variable: string, operator: 'equals' | 'gt' | 'lt' | 'contains' | 'exists', value: string, yes: string, no?: string): FlowNode => ({ id, type: 'condition', variable, operator, value, next: yes, ...(no ? { elseNext: no } : null) });
export const BACK = (to: string, id = 'back'): Btn[] => [{ id, label: ['⬅️ Back to the menu', '⬅️ Назад в меню'], next: to }];

export const back: Pair = ['Back to the chat', 'Вернуться в чат'];
export const closeButton = (withChat: boolean) => (withChat ? [{ id: 'back', type: 'button' as const, label: t(back), action: 'close' as const }] : []);
export const SOON = () => new Date(Date.now() + 30 * 86_400_000).toISOString();

/** A header: a title that is a name stays as it is; one that is a pair of texts is translated */
export const header = (title: string | Pair, subtitle: Pair) => ({ id: 'h', type: 'header' as const, title: typeof title === 'string' ? tr(title, title) : t(title), subtitle: t(subtitle) });
export const list = (id: string, title: Pair, items: { emoji: string; title: Pair; text?: Pair }[]) => ({
  id,
  type: 'list' as const,
  title: t(title),
  items: items.map((i) => ({ emoji: i.emoji, title: t(i.title), ...(i.text ? { text: t(i.text) } : null) })),
});
export const rows = (id: string, title: Pair, entries: [Pair, Pair][]) => ({ id, type: 'rows' as const, title: t(title), rows: entries.map(([label, value]) => ({ label: t(label), value: t(value) })) });
export const field = (name: string, label: Pair, type: 'text' | 'phone' | 'longtext', required = false) => ({ name, label: t(label), type, ...(required ? { required } : null) });
export const appForm = (id: string, formName: Pair, submit: Pair, success: Pair, fields: ReturnType<typeof field>[]) => ({
  id,
  type: 'form' as const,
  formName: t(formName),
  submitLabel: t(submit),
  successText: t(success),
  fields,
});
/** A bar in the Mini App that fills as people send a form, e.g. a house's tokens */
export const progress = (id: string, label: Pair, goal: number, formName: Pair) => ({ id, type: 'progress' as const, label: t(label), goal, source: 'submissions' as const, formName: t(formName) });
export const text = (id: string, p: Pair) => ({ id, type: 'text' as const, text: t(p) });
export const faq = (id: string, title: Pair, items: [Pair, Pair][]) => ({ id, type: 'faq' as const, title: t(title), items: items.map(([a, b]) => ({ q: t(a), a: t(b) })) });
export const contact = (extra: { email?: string; address?: Pair; hours?: Pair } = {}) => ({
  id: 'c',
  type: 'contact' as const,
  ...(extra.email ? { email: extra.email } : null),
  ...(extra.address ? { address: t(extra.address) } : null),
  ...(extra.hours ? { hours: t(extra.hours) } : null),
});

export const NAME: Pair = ['Your name', 'Ваше имя'];
export const AGE: Pair = ['Your age', 'Ваш возраст'];
export const PARENT_PHONE: Pair = ["Parent or guardian's phone", 'Телефон родителя или опекуна'];

export interface Larp {
  id: string;
  name: Pair;
  emoji: string;
  description: Pair;
  appDescription: Pair;
  flow: FlowNode[];
  /** The Mini App; `withChat` adds the way back to the chat */
  app: (withChat: boolean) => MiniApp;
}

export const SAFETY_POINTS: Pair = [
  '• Only soft, padded props. No real weapons, ever.\n• Say STOP and the game freezes at once.\n• Be kind: no bullying, in or out of character.\n• Stay with your group and tell a game master if you leave.\n• You can step out of the game any time. That is always okay.',
  '• Только мягкие реквизитные предметы. Никакого настоящего оружия.\n• Скажите «СТОП», и игра сразу замирает.\n• Будьте добры друг к другу: никакой травли, ни в игре, ни вне её.\n• Держитесь своей группы и скажите мастеру, если уходите.\n• Выйти из игры можно в любой момент. Это всегда нормально.',
];

