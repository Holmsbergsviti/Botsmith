import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { RU } from './ru';
import { loadLanguage, ruPlural, translate, translateServerError } from './index';

beforeAll(() => loadLanguage('ru'));

// Every t('literal') in the app must have a Russian translation with the same {placeholders}.
const SRC = join(__dirname, '..');
const CALL = /\bt\(\s*(['"])((?:\\.|(?!\1).)*?)\1/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'i18n' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });
}

const unescape = (s: string) => s.replace(/\\n/g, '\n').replace(/\\(['"\\])/g, '$1');
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

const used = new Map<string, string>();
for (const file of sourceFiles(SRC)) {
  for (const match of readFileSync(file, 'utf8').matchAll(CALL)) used.set(unescape(match[2]!), file.slice(SRC.length + 1));
}

describe('i18n', () => {
  it('translates every t() string into Russian', () => {
    const missing = [...used].filter(([text]) => !(text in RU)).map(([text, file]) => `${file}: ${text}`);
    expect(missing).toEqual([]);
  });

  it('keeps the same placeholders', () => {
    const wrong = Object.entries(RU)
      // A "|" separates plural forms, but "||" is a spoiler marker in game texts and is just characters
      .filter(([en, ru]) => (ru.includes('||') ? [ru] : ru.split('|')).some((form) => placeholders(form) !== placeholders(en)))
      .map(([en, ru]) => `${en} -> ${ru}`);
    expect(wrong).toEqual([]);
  });

  it('picks Russian plural forms', () => {
    const forms = ['бот', 'бота', 'ботов'];
    expect([1, 2, 5, 11, 21, 22, 25, 112].map((n) => ruPlural(n, forms))).toEqual(['бот', 'бота', 'ботов', 'ботов', 'бот', 'бота', 'ботов', 'ботов']);
    expect(translate('en', 'Hi {name}', { name: 'Ann' })).toBe('Hi Ann');
  });

  it('translates server messages that carry values', () => {
    expect(translateServerError('ru', 'Too many attempts. Please wait 5 minutes and try again.')).toBe(
      'Слишком много попыток. Подождите 5 минут и попробуйте снова.',
    );
    expect(translateServerError('ru', 'Command /menu already exists for this bot')).toBe('Команда /menu уже существует');
    expect(translateServerError('en', 'Bot not found')).toBe('Bot not found');
  });
});
