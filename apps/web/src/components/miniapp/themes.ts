import type React from 'react';
import type { AppTheme, MiniApp } from '@hob/flow';
import { APP_FONTS } from './partStyle';

// Whole-app looks. A preset sets the main colour and the theme in one go; every value can then be changed on its own.

export interface ThemePreset {
  id: string;
  /** English name, shown through t() */
  name: string;
  accent: string;
  /** Left out: Telegram's own colours */
  theme?: AppTheme;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'telegram', name: 'Telegram', accent: '#1E1B4B' },
  {
    id: 'midnight',
    name: 'Midnight',
    accent: '#0284c7',
    theme: { bg: '#0f172a', text: '#e2e8f0', hint: '#94a3b8', card: '#1e293b', font: 'modern', corners: 'soft' },
  },
  {
    id: 'cafe',
    name: 'Café',
    accent: '#b45309',
    theme: { bg: '#fffaf3', text: '#3b2a20', hint: '#7c6350', card: '#f4e8d8', font: 'elegant', corners: 'soft' },
  },
  {
    id: 'garden',
    name: 'Garden',
    accent: '#15803d',
    theme: { bg: '#f6fbf7', text: '#1b3a2b', hint: '#4f6f5e', card: '#e4f2e8', font: 'rounded', corners: 'round' },
  },
  {
    id: 'poster',
    name: 'Poster',
    accent: '#ea580c',
    theme: { bg: '#111111', text: '#fafafa', hint: '#a3a3a3', card: '#1f1f1f', font: 'display', corners: 'sharp' },
  },
  {
    id: 'blush',
    name: 'Blush',
    accent: '#be185d',
    theme: { bg: '#fff7fb', text: '#4a2340', hint: '#8a5b7a', card: '#fde7f3', font: 'elegant', corners: 'round' },
  },
  {
    id: 'clean',
    name: 'Clean blue',
    accent: '#2563eb',
    theme: { bg: '#f8fafc', text: '#0f172a', hint: '#64748b', card: '#e2e8f0', font: 'modern', corners: 'soft' },
  },
];

const sameTheme = (a: AppTheme | undefined, b: AppTheme | undefined) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

/** The preset the app looks like right now, if it has not been changed by hand since */
export const currentPreset = (app: Pick<MiniApp, 'accent' | 'theme'>): ThemePreset | undefined =>
  THEME_PRESETS.find((p) => p.accent.toLowerCase() === app.accent.toLowerCase() && sameTheme(p.theme, app.theme));

/** The app's colours are Telegram's theme variables, so a theme just sets those for everything inside the app */
export function themeCss(theme: AppTheme | undefined): React.CSSProperties {
  const css: Record<string, string> = {};
  if (theme?.bg) css['--tg-theme-bg-color'] = theme.bg;
  if (theme?.text) css['--tg-theme-text-color'] = theme.text;
  if (theme?.hint) css['--tg-theme-hint-color'] = theme.hint;
  if (theme?.card) css['--tg-theme-secondary-bg-color'] = theme.card;
  if (theme?.font) css.fontFamily = APP_FONTS[theme.font].family;
  return css as React.CSSProperties;
}

/** The class that rounds or squares every card, button and field (see index.css); soft is the plain look */
export const cornersClass = (theme: AppTheme | undefined) => (theme?.corners && theme.corners !== 'soft' ? `app-corners-${theme.corners}` : '');

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
/** WCAG contrast ratio between two #rrggbb colours, from 1 (the same) to 21 (black on white) */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
