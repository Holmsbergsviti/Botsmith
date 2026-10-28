import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// The site is written in English; other languages map each English string to its translation.
// Wrap visible text in t('...'); strings with no translation yet show in English.
// Placeholders: t('Hi {name}', { name }). Russian plurals: 'бот|бота|ботов' with a numeric `count`.

export const LANGUAGES = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'ru', label: 'Русский', short: 'RU' },
] as const;
export type Lang = (typeof LANGUAGES)[number]['id'];

// Russian (with every template's text) is a separate download, fetched only by people who use it
const DICTIONARIES: Partial<Record<Lang, Record<string, string>>> = {};
const LOADERS: Partial<Record<Lang, () => Promise<Record<string, string>>>> = { ru: () => import('./ru').then((m) => m.RU) };

export const languageLoaded = (lang: Lang) => !LOADERS[lang] || !!DICTIONARIES[lang];

/** Fetches a language's dictionary once; English needs none. */
export async function loadLanguage(lang: Lang): Promise<void> {
  const load = LOADERS[lang];
  if (load && !DICTIONARIES[lang]) DICTIONARIES[lang] = await load();
}
const STORAGE_KEY = 'lang';

// The language on screen, for code outside React (the API client translates server errors with it)
let activeLang: Lang = 'en';
export const activeLanguage = () => activeLang;
/** BCP 47 locale of the language on screen, for dates formatted outside React */
export const activeLocale = () => (activeLang === 'ru' ? 'ru-RU' : 'en-US');

type Vars = Record<string, string | number>;
/** The translate function from useT(), for helpers outside components */
export type TFn = (text: string, vars?: Vars) => string;

/** Russian picks one of three forms: 1 бот, 2 бота, 5 ботов (and 21 бот, 11 ботов) */
export function ruPlural(n: number, forms: string[]): string {
  const [one, few, many] = [forms[0]!, forms[1] ?? forms[0]!, forms[2] ?? forms[1] ?? forms[0]!];
  const abs = Math.abs(Math.trunc(n));
  if (abs % 10 === 1 && abs % 100 !== 11) return one;
  if (abs % 10 >= 2 && abs % 10 <= 4 && (abs % 100 < 12 || abs % 100 > 14)) return few;
  return many;
}

/** English as written, with placeholders filled: the default for helpers that take a translate function */
export const english: TFn = (text, vars) => translate('en', text, vars);

export function translate(lang: Lang, text: string, vars?: Vars): string {
  let out = DICTIONARIES[lang]?.[text] ?? text;
  if (lang !== 'en' && out.includes('|') && typeof vars?.count === 'number') out = ruPlural(vars.count, out.split('|'));
  if (vars) out = out.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
  return out;
}

/** Puts links or other elements into a translated sentence: withNodes(t('Read the {terms}'), { terms: <Link /> }) */
export function withNodes(text: string, nodes: Record<string, React.ReactNode>): React.ReactNode[] {
  return text
    .split(/\{(\w+)\}/g)
    .map((part, i) => (i % 2 ? <React.Fragment key={i}>{part in nodes ? nodes[part] : `{${part}}`}</React.Fragment> : part));
}

// Messages from the API and the shared flow schema are English and some carry values;
// each pattern turns one into a dictionary key with {placeholders} (`count` picks plurals)
const MESSAGE_PATTERNS: [RegExp, string, (m: RegExpExecArray) => Vars][] = [
  [
    /^Too many attempts\. Please wait (\d+) minutes? and try again\.$/,
    'Too many attempts. Please wait {minutes} minutes and try again.',
    (m) => ({ minutes: m[1]!, count: Number(m[1]) }),
  ],
  [
    /^That key already belongs to your bot "(.+)"\. Each Telegram bot can only be in one place, so make a new bot in @BotFather \(\/newbot\) and paste its key here\.$/,
    'That key already belongs to your bot "{name}". Each Telegram bot can only be in one place, so make a new bot in @BotFather (/newbot) and paste its key here.',
    (m) => ({ name: m[1]! }),
  ],
  [/^Two start blocks use (.+)$/, 'Two start blocks use {trigger}', (m) => ({ trigger: m[1]! })],
  [/^Quiz "(.+)" needs a right answer$/, 'Quiz "{id}" needs a right answer', (m) => ({ id: m[1]! })],
  [/^Block "(.+)" points to missing block "(.+)"$/, 'Block "{id}" points to missing block "{target}"', (m) => ({ id: m[1]!, target: m[2]! })],
  [/^Duplicate node id "(.+)"$/, 'Duplicate node id "{id}"', (m) => ({ id: m[1]! })],
  [/^String must contain at least (\d+) character\(s\)$/, 'Must be at least {count} characters', (m) => ({ count: Number(m[1]) })],
  [/^String must contain at most (\d+) character\(s\)$/, 'Must be at most {count} characters', (m) => ({ count: Number(m[1]) })],
  [/^Command (\S+) already exists(?: for this bot)?$/, 'Command {trigger} already exists', (m) => ({ trigger: m[1]! })],
  [/^Free allows (\d+) bots?\. Delete the others first\.$/, 'Free allows {count} bot. Delete the others first.', (m) => ({ count: Number(m[1]) })],
  [/^Please fill in "(.+)"$/, 'Please fill in "{field}"', (m) => ({ field: m[1]! })],
  [/^Telegram can't find (.+)\. Check the username and that it's public\.$/, "Telegram can't find {chat}. Check the username and that it's public.", (m) => ({ chat: m[1]! })],
  [/^Add @(.+) as an admin of (.+) first, then try again\.$/, 'Add @{bot} as an admin of {chat} first, then try again.', (m) => ({ bot: m[1]!, chat: m[2]! })],
  [/^Telegram refused the post: (.+)$/, 'Telegram refused the post: {reason}', (m) => ({ reason: m[1]! })],
  [/^Telegram refused: (.+)$/, 'Telegram refused: {reason}', (m) => ({ reason: m[1]! })],
  [/^The AI service answered with an error \((.+)\)\.$/, 'The AI service answered with an error ({status}).', (m) => ({ status: m[1]! })],
  [
    /^This bot reached the safety limit of (\d+) AI answers today\. It resets at midnight UTC\.$/,
    'This bot reached the safety limit of {count} AI answers today. It resets at midnight UTC.',
    (m) => ({ count: Number(m[1]) }),
  ],
];

/** Translates a message that came from the server or the flow schema */
export function translateServerError(lang: Lang, message: string): string {
  if (lang === 'en') return message;
  for (const [pattern, key, vars] of MESSAGE_PATTERNS) {
    const m = pattern.exec(message);
    if (m) return translate(lang, key, vars(m));
  }
  return translate(lang, message);
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch {
    // Storage can be blocked; fall back to the browser's language
  }
  const browser = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : '';
  return /^(ru|be|kk)\b/.test(browser) ? 'ru' : 'en';
}

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (text: string, vars?: Vars) => string;
  /** Translates English messages from the API or the flow schema, including ones with values in them */
  tMessage: (message: string) => string;
  /** BCP 47 locale for dates and numbers */
  locale: string;
}

const I18nContext = createContext<I18n>({
  lang: 'en',
  setLang: () => undefined,
  t: (text, vars) => translate('en', text, vars),
  tMessage: (message) => message,
  locale: 'en-US',
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  // False while a Russian visitor's dictionary downloads, so English doesn't flash first
  const [ready, setReady] = useState(() => languageLoaded(lang));
  activeLang = lang;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (ready) return;
    loadLanguage(lang)
      // Offline or the download failed: carry on in English
      .catch(() => setLangState('en'))
      .finally(() => setReady(true));
  }, [lang, ready]);

  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not saved; the choice still applies until the page reloads
    }
    // Switch once the words are there
    loadLanguage(next)
      .then(() => setLangState(next))
      .catch(() => undefined);
  }, []);

  const value = useMemo<I18n>(
    () => ({ lang, setLang, t: (text, vars) => translate(lang, text, vars), tMessage: (message) => translateServerError(lang, message), locale: activeLocale() }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{ready ? children : null}</I18nContext.Provider>;
}

export const useT = () => useContext(I18nContext);

/** EN / RU toggle for headers and footers */
export function LanguageSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const { lang, setLang, t } = useT();
  const next = lang === 'en' ? LANGUAGES[1] : LANGUAGES[0];
  return (
    <button
      type="button"
      onClick={() => setLang(next.id)}
      title={t('Switch language')}
      aria-label={`${t('Switch language')}: ${next.label}`}
      className={
        className ??
        // Both languages show, the current one lit: a tap switches to the other
        `group inline-flex h-9 items-center rounded-full p-0.5 text-xs font-semibold transition-colors ${
          dark ? 'bg-white/10 hover:bg-white/15' : 'bg-gray-100 hover:bg-gray-200'
        }`
      }
    >
      {className ? (
        next.short
      ) : (
        LANGUAGES.map((l) => (
          <span
            key={l.id}
            className={`rounded-full px-2.5 py-1.5 transition-colors ${
              l.id === lang ? (dark ? 'bg-white text-hob-indigo shadow-sm' : 'bg-white text-hob-indigo shadow-sm') : dark ? 'text-white/60' : 'text-gray-500'
            }`}
          >
            {l.short}
          </span>
        ))
      )}
    </button>
  );
}
