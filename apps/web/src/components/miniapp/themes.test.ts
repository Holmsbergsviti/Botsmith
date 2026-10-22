import { describe, expect, it } from 'vitest';
import { appSchema, type MiniApp } from '@hob/flow';
import { usedFonts } from './partStyle';
import { THEME_PRESETS, contrast, cornersClass, currentPreset, themeCss } from './themes';

const app = (patch: Partial<MiniApp>): MiniApp => ({ version: 1, buttonText: 'Open', accent: '#1E1B4B', blocks: [], ...patch });

describe('theme presets', () => {
  it.each(THEME_PRESETS)('$id is a valid app theme', ({ accent, theme }) => {
    expect(appSchema.safeParse(app({ accent, theme })).success).toBe(true);
  });

  it.each(THEME_PRESETS.filter((p) => p.theme?.bg))('$id keeps text readable on its page and cards, and the white button text on its main colour', ({ accent, theme }) => {
    const { bg, text, hint, card } = theme!;
    expect(contrast(text!, bg!)).toBeGreaterThanOrEqual(7);
    expect(contrast(text!, card!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hint!, bg!)).toBeGreaterThanOrEqual(3);
    // Buttons are bold and large, so the large-text limit applies
    expect(contrast('#ffffff', accent)).toBeGreaterThanOrEqual(3);
  });

  it('has a different name and look for each', () => {
    expect(new Set(THEME_PRESETS.map((p) => p.id)).size).toBe(THEME_PRESETS.length);
    expect(new Set(THEME_PRESETS.map((p) => JSON.stringify([p.accent, p.theme]))).size).toBe(THEME_PRESETS.length);
  });
});

describe('currentPreset', () => {
  it('recognises an app that looks like a preset, and stops once it was changed by hand', () => {
    const midnight = THEME_PRESETS.find((p) => p.id === 'midnight')!;
    expect(currentPreset(app({ accent: midnight.accent, theme: midnight.theme }))?.id).toBe('midnight');
    expect(currentPreset(app({ accent: midnight.accent.toUpperCase(), theme: midnight.theme }))?.id).toBe('midnight');
    expect(currentPreset(app({ accent: midnight.accent, theme: { ...midnight.theme, bg: '#000000' } }))).toBeUndefined();
    expect(currentPreset(app({ accent: '#123456', theme: midnight.theme }))).toBeUndefined();
  });
  it('treats an app without a theme and the default colour as the Telegram look', () => {
    expect(currentPreset(app({}))?.id).toBe('telegram');
  });
});

describe('themeCss and cornersClass', () => {
  it("sets Telegram's colour variables for what the theme gives, and the font", () => {
    expect(themeCss({ bg: '#111111', text: '#fafafa', hint: '#a3a3a3', card: '#1f1f1f', font: 'serif' })).toEqual({
      '--tg-theme-bg-color': '#111111',
      '--tg-theme-text-color': '#fafafa',
      '--tg-theme-hint-color': '#a3a3a3',
      '--tg-theme-secondary-bg-color': '#1f1f1f',
      fontFamily: "'Lora', Georgia, serif",
    });
  });
  it('leaves everything else to Telegram', () => {
    expect(themeCss(undefined)).toEqual({});
    expect(themeCss({ corners: 'round' })).toEqual({});
    expect(themeCss({ card: '#eeeeee' })).toEqual({ '--tg-theme-secondary-bg-color': '#eeeeee' });
  });
  it('names a class for square and round corners, none for soft', () => {
    expect(cornersClass({ corners: 'sharp' })).toBe('app-corners-sharp');
    expect(cornersClass({ corners: 'round' })).toBe('app-corners-round');
    expect(cornersClass({ corners: 'soft' })).toBe('');
    expect(cornersClass(undefined)).toBe('');
  });
});

describe('contrast', () => {
  it('is 21 for black on white, 1 for the same colour, and does not care about the order', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast('#336699', '#336699')).toBe(1);
    expect(contrast('#ffffff', '#336699')).toBe(contrast('#336699', '#ffffff'));
  });
});

describe('fonts to load', () => {
  it("includes the theme's font even when no block asks for one", () => {
    expect(usedFonts(app({ theme: { font: 'handwriting' } }))).toEqual(['handwriting']);
    expect(usedFonts(app({}))).toEqual([]);
  });
});
