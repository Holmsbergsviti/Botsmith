import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MiniApp } from '@hob/flow';
import AppRenderer from './AppRenderer';
import { partsOf } from './parts';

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

describe('styled parts', () => {
  it("styles one text of a block and leaves the others alone", () => {
    const html = render([{ id: 'h', type: 'header', title: 'Hello', subtitle: 'World', styles: { title: { color: '#ff0000', size: 40, emoji: '🎬' } } }]);
    expect(html).toContain('color:#ff0000');
    expect(html).toContain('font-size:40px');
    expect(html.indexOf('🎬')).toBeLessThan(html.indexOf('Hello'));
    expect(html.match(/color:#ff0000/g)).toHaveLength(1);
  });
  it('styles a picture without putting anything inside it', () => {
    const html = render([{ id: 'i', type: 'image', url: 'https://example.com/a.png', styles: { picture: { radius: 24, borderWidth: 3, borderColor: '#00ff00', shadow: 'medium' } } }]);
    expect(html).toContain('border-radius:24px');
    expect(html).toContain('border:3px solid #00ff00');
    expect(html).toMatch(/<img[^>]*\/?>/);
  });
  it('styles the different buttons of a product and a form separately', () => {
    const html = render([
      { id: 'p', type: 'product', title: 'Mug', price: 50, styles: { buy: { bg: '#123456' }, title: { italic: true } } },
      { id: 'f', type: 'form', formName: 'F', submitLabel: 'Send', fields: [{ name: 'a', label: 'A', type: 'text' }], styles: { submit: { bg: '#654321' } } },
    ]);
    expect(html).toContain('background:#123456');
    expect(html).toContain('background:#654321');
    expect(html).toContain('font-style:italic');
  });
  it('marks parts for clicking only in the builder preview', () => {
    const block = { id: 't', type: 'text' as const, text: 'Hi' };
    expect(render([block])).not.toContain('data-part');
    const preview = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }} stats={stats} handlers={handlers} onSelect={() => {}} selectedId="t" selectedPart="text" />,
    );
    expect(preview).toContain('data-part="text"');
    expect(preview).toContain('outline-violet-500');
  });
});

describe('the parts the inspector offers', () => {
  const url = 'https://example.com/a.png';
  const blocks: MiniApp['blocks'] = [
    { id: 'header', type: 'header', title: 'T', subtitle: 'S', imageUrl: url },
    { id: 'text', type: 'text', text: 'T' },
    { id: 'image', type: 'image', url, caption: 'C' },
    { id: 'button', type: 'button', label: 'B', action: 'close' },
    { id: 'product', type: 'product', title: 'T', description: 'D', imageUrl: url, price: 5 },
    { id: 'form', type: 'form', formName: 'F', submitLabel: 'Send', fields: [{ name: 'a', label: 'A', type: 'text' }] },
    { id: 'progress', type: 'progress', label: 'L', goal: 10, source: 'stars' },
    { id: 'leaderboard', type: 'leaderboard', title: 'T', limit: 5 },
    { id: 'faq', type: 'faq', title: 'T', items: [{ q: 'Q', a: 'A' }] },
    { id: 'countdown', type: 'countdown', label: 'L', until: '2999-01-01T00:00:00.000Z' },
    { id: 'video', type: 'video', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', caption: 'C' },
    { id: 'list', type: 'list', title: 'T', items: [{ title: 'I' }] },
    { id: 'reviews', type: 'reviews', title: 'T', items: [{ name: 'N', text: 'T', rating: 5 }] },
    { id: 'mylist', type: 'mylist', title: 'T', list: 'Films' },
    { id: 'rows', type: 'rows', title: 'T', rows: [{ label: 'A', value: 'B' }] },
  ];
  it('can all be clicked in the preview', () => {
    for (const block of blocks) {
      const html = renderToStaticMarkup(
        <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
      );
      for (const part of partsOf(block.type)) {
        if (block.type === 'countdown' && part.key === 'done') continue; // only shown once the time is up
        expect(html, `${block.type} › ${part.key}`).toContain(`data-part="${part.key}"`);
      }
    }
  });
  it('shows the message of a countdown that has finished', () => {
    const html = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [{ id: 'c', type: 'countdown', label: 'L', until: '2000-01-01T00:00:00.000Z' }] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
    );
    expect(html).toContain('data-part="done"');
  });
});
