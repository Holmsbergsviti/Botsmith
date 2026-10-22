import type React from 'react';
import { appFonts, fontWeights, shadows, type MiniApp, allBlocks, type PartStyle } from '@hob/flow';

// Turns a part's style into CSS, and loads the web fonts an app uses. Used by the real app and the builder's preview.

type Font = (typeof appFonts)[number];

/** Each font: how it is named in the picker, its CSS stack, and what to ask Google Fonts for */
export const APP_FONTS: Record<Font, { label: string; family: string; google: string }> = {
  serif: { label: 'Serif', family: "'Lora', Georgia, serif", google: 'Lora:wght@400;500;700' },
  mono: { label: 'Monospace', family: "'Roboto Mono', ui-monospace, monospace", google: 'Roboto+Mono:wght@400;500;700' },
  rounded: { label: 'Rounded', family: "'Nunito', ui-rounded, system-ui, sans-serif", google: 'Nunito:wght@400;600;800' },
  display: { label: 'Poster', family: "'Bebas Neue', Impact, sans-serif", google: 'Bebas+Neue' },
  handwriting: { label: 'Handwriting', family: "'Caveat', cursive", google: 'Caveat:wght@400;600;700' },
  elegant: { label: 'Elegant', family: "'Playfair Display', Georgia, serif", google: 'Playfair+Display:wght@400;600;800' },
  modern: { label: 'Modern', family: "'Montserrat', system-ui, sans-serif", google: 'Montserrat:wght@400;600;800' },
};

const WEIGHT: Record<(typeof fontWeights)[number], number> = { normal: 400, medium: 500, bold: 700 };
const SHADOW: Record<(typeof shadows)[number], string> = {
  soft: '0 1px 3px rgba(0,0,0,0.18)',
  medium: '0 4px 12px rgba(0,0,0,0.22)',
  strong: '0 8px 24px rgba(0,0,0,0.32)',
};

/** The CSS for a style. Only what the style sets is returned, so the rest keeps the app's own look. */
export function partCss(style: PartStyle | undefined): React.CSSProperties {
  if (!style) return {};
  const css: React.CSSProperties = {};
  if (style.color) css.color = style.color;
  if (style.bg) css.background = style.bg;
  if (style.size) css.fontSize = style.size;
  if (style.weight) css.fontWeight = WEIGHT[style.weight];
  if (style.italic) css.fontStyle = 'italic';
  if (style.align) css.textAlign = style.align;
  if (style.font) css.fontFamily = APP_FONTS[style.font].family;
  if (style.radius !== undefined) css.borderRadius = style.radius;
  if (style.pad !== undefined) css.padding = style.pad;
  if (style.borderWidth) css.border = `${style.borderWidth}px solid ${style.borderColor ?? 'currentColor'}`;
  if (style.shadow) css.boxShadow = SHADOW[style.shadow];
  return css;
}

/** The fonts an app uses anywhere, in a stable order */
export function usedFonts(app: Pick<MiniApp, 'blocks' | 'pages' | 'theme'>): Font[] {
  const used = new Set<Font>();
  if (app.theme?.font) used.add(app.theme.font);
  for (const block of allBlocks(app)) for (const style of Object.values(block.styles ?? {})) if (style.font) used.add(style.font);
  return appFonts.filter((font) => used.has(font));
}

export const fontsUrl = (fonts: Font[]): string | null =>
  fonts.length ? `https://fonts.googleapis.com/css2?${fonts.map((f) => `family=${APP_FONTS[f].google}`).join('&')}&display=swap` : null;
