import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MiniApp } from '@hob/flow';
import AppRenderer from './AppRenderer';

const stats = { progress: {}, leaderboard: [] };
const handlers = { onSubmit: async () => {}, onBuy: async () => {}, onLink: () => {}, onClose: () => {} };
const render = (blocks: MiniApp['blocks']) =>
  renderToStaticMarkup(<AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks }} stats={stats} handlers={handlers} />);

describe('styled blocks', () => {
  it('keeps the default look when nothing is styled', () => {
    const html = render([{ id: 'b', type: 'button', label: 'Go', action: 'close' }]);
    expect(html).toContain('background:#112233');
    expect(html).toContain('py-3');
  });
  it("draws a button's own look and icon", () => {
    const html = render([
      { id: 'b', type: 'button', label: 'Watch', action: 'close', styles: { button: { bg: '#ff0000', color: '#ffffff', radius: 0, borderWidth: 2, borderColor: '#000000', shadow: 'soft', emoji: '🎬', pad: 10 } } },
    ]);
    expect(html).toContain('background:#ff0000');
    expect(html).toContain('border:2px solid #000000');
    expect(html).toContain('border-radius:0');
    expect(html).toContain('🎬');
    expect(html).not.toContain('py-3');
    expect(html.indexOf('🎬')).toBeLessThan(html.indexOf('Watch'));
  });
  it('puts the icon after the label when asked', () => {
    const html = render([{ id: 'b', type: 'button', label: 'Next', action: 'close', styles: { button: { emoji: '➡️', iconSide: 'right' } } }]);
    expect(html.indexOf('➡️')).toBeGreaterThan(html.indexOf('Next'));
  });
  it('styles the whole block', () => {
    const html = render([{ id: 't', type: 'text', text: 'Hello', styles: { block: { bg: '#eeeeee', radius: 16, pad: 12, font: 'serif', size: 22 } } }]);
    expect(html).toContain('background:#eeeeee');
    expect(html).toContain('padding:12px');
    expect(html).toContain('font-size:22px');
    expect(html).toContain('Lora');
  });
});
