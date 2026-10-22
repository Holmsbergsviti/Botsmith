import { describe, expect, it } from 'vitest';
import { appFonts } from '@hob/flow';
import { APP_FONTS, fontsUrl, partCss, usedFonts } from './partStyle';

describe('partCss', () => {
  it('returns nothing for no style, so the default look stays', () => {
    expect(partCss(undefined)).toEqual({});
    expect(partCss({})).toEqual({});
  });
  it('maps every field to CSS', () => {
    expect(
      partCss({ color: '#ff0000', bg: '#00ff00', size: 20, weight: 'bold', italic: true, align: 'center', font: 'serif', radius: 0, pad: 12, borderWidth: 2, borderColor: '#000000', shadow: 'soft' }),
    ).toEqual({
      color: '#ff0000',
      background: '#00ff00',
      fontSize: 20,
      fontWeight: 700,
      fontStyle: 'italic',
      textAlign: 'center',
      fontFamily: APP_FONTS.serif.family,
      borderRadius: 0,
      padding: 12,
      border: '2px solid #000000',
      boxShadow: '0 1px 3px rgba(0,0,0,0.18)',
    });
  });
  it('draws a border in the text colour when no border colour is set, and none at width 0', () => {
    expect(partCss({ borderWidth: 1 }).border).toBe('1px solid currentColor');
    expect(partCss({ borderWidth: 0 }).border).toBeUndefined();
  });
});

describe('fonts', () => {
  it('describes every font the schema allows', () => {
    for (const font of appFonts) expect(APP_FONTS[font].family).toContain(',');
  });
  it('lists only the fonts an app uses, once each, across pages', () => {
    const app = {
      blocks: [{ id: 'a', type: 'divider' as const, styles: { block: { font: 'mono' as const }, other: { font: 'mono' as const } } }],
      pages: [{ id: 'p', title: 'P', blocks: [{ id: 'b', type: 'divider' as const, styles: { block: { font: 'serif' as const } } }] }],
    };
    expect(usedFonts(app)).toEqual(['serif', 'mono']);
    expect(usedFonts({ blocks: [{ id: 'c', type: 'divider' }] })).toEqual([]);
  });
  it('builds one Google Fonts link, or none', () => {
    expect(fontsUrl([])).toBeNull();
    expect(fontsUrl(['serif', 'display'])).toBe('https://fonts.googleapis.com/css2?family=Lora:wght@400;500;700&family=Bebas+Neue&display=swap');
  });
});
