import type { MiniApp } from '@hob/flow';
import type { TFn } from '../../i18n';

// Like components/flow/localize.ts: a loaded template becomes the owner's app, so its texts
// are translated into the language the owner is using the site in.

// Keys whose text people read. Others (urls, ids, a form field's `name`, people's names in reviews) stay as they are.
const TEXT_KEYS = new Set([
  'title',
  'subtitle',
  'text',
  'label',
  'description',
  'submitLabel',
  'successText',
  'doneText',
  'caption',
  'q',
  'a',
  'hours',
  'buttonText',
  'homeTitle',
  'formName',
  'value',
  'placeholder',
  'emptyText',
]);

function walk(value: unknown, t: TFn): unknown {
  if (Array.isArray(value)) return value.map((v) => walk(v, t));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, typeof v === 'string' ? (TEXT_KEYS.has(key) && v ? t(v) : v) : walk(v, t)]),
    );
  }
  return value;
}

/** A copy of the app with every text people read run through `t`. */
export const localizeApp = (app: MiniApp, t: TFn): MiniApp => walk(app, t) as MiniApp;

/** Every text `localizeApp` translates, for the test that checks they all have a Russian version. */
export function appTexts(app: MiniApp): string[] {
  const seen: string[] = [];
  localizeApp(app, (text) => {
    seen.push(text);
    return text;
  });
  return seen;
}
