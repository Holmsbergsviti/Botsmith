import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MiniApp } from '@hob/flow';
import AppRenderer from './AppRenderer';
import { BLOCK_ROWS, hasPickableParts, partsOf } from './parts';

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
    const block = { id: 't', type: 'header' as const, title: 'Hi' };
    expect(render([block])).not.toContain('data-part');
    const preview = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }} stats={stats} handlers={handlers} onSelect={() => {}} selectedId="t" selectedPart="title" />,
    );
    expect(preview).toContain('data-part="title"');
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
        // A block with one part is styled as a whole, so clicking it picks the block
        if (hasPickableParts(block.type)) expect(html, `${block.type} › ${part.key}`).toContain(`data-part="${part.key}"`);
        else expect(html, `${block.type} › ${part.key}`).not.toContain('data-part');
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

describe('styled rows', () => {
  const faq = (styles: Record<string, object>): MiniApp['blocks'] => [
    { id: 'f', type: 'faq', items: [{ q: 'First?', a: 'One' }, { q: 'Second?', a: 'Two' }], styles: styles as never },
  ];
  it('styles one row and leaves the other alone', () => {
    const html = render(faq({ 'items.1.q': { color: '#ff0000' } }));
    expect(html.match(/color:#ff0000/g)).toHaveLength(1);
    expect(html.indexOf('color:#ff0000')).toBeGreaterThan(html.indexOf('First?'));
  });
  it('styles every row at once, and lets a single row win', () => {
    const html = render(faq({ 'items.q': { color: '#0000ff', size: 18 }, 'items.1.q': { color: '#ff0000' } }));
    expect(html.match(/font-size:18px/g)).toHaveLength(2);
    expect(html.match(/color:#0000ff/g)).toHaveLength(1);
    expect(html.match(/color:#ff0000/g)).toHaveLength(1);
  });
  it('styles form fields, reviews, price rows and gallery pictures', () => {
    const html = render([
      { id: 'form', type: 'form', formName: 'F', submitLabel: 'Send', fields: [{ name: 'a', label: 'A', type: 'text' }, { name: 'b', label: 'B', type: 'longtext' }], styles: { 'fields.input': { radius: 0, borderWidth: 2 }, 'fields.1.label': { color: '#00ff00' } } },
      { id: 'rev', type: 'reviews', items: [{ name: 'N', text: 'T', rating: 4 }], styles: { 'items.0.card': { bg: '#abcdef' } } },
      { id: 'rows', type: 'rows', rows: [{ label: 'Tea', value: '2' }], styles: { 'rows.value': { weight: 'bold' } } },
      { id: 'gal', type: 'gallery', images: [{ url: 'https://example.com/a.png' }], styles: { 'images.picture': { radius: 20 } } },
    ]);
    expect(html.match(/border:2px solid/g)).toHaveLength(2);
    expect(html).toContain('color:#00ff00');
    expect(html).toContain('background:#abcdef');
    expect(html).toContain('font-weight:700');
    expect(html).toContain('border-radius:20px');
  });
  it('shows a price list\'s extra fields under the name, and leaves out empty ones', () => {
    const html = render([
      {
        id: 'p',
        type: 'rows',
        fields: [{ key: 'f1', label: 'Description' }, { key: 'f2', label: 'Notes' }],
        rows: [
          { label: 'Haircut', value: '20 €', values: { f1: 'Wash and cut' } },
          { label: 'Beard', value: '10 €' },
        ],
        styles: { 'rows.f1': { color: '#123456' } },
      },
    ]);
    expect(html).toContain('Wash and cut');
    expect(html).toContain('color:#123456');
    // The field's name is for the editor; nobody sees it, and a row without a value shows no empty line
    expect(html).not.toContain('Description');
    expect(html.match(/<dd/g)).toHaveLength(3);
  });
  it('can click every field of every row in the preview', () => {
    const block: MiniApp['blocks'][number] = {
      id: 'faq',
      type: 'faq',
      items: [{ q: 'Q', a: 'A' }],
    };
    const html = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
    );
    for (const key of ['items.0.card', 'items.0.q', 'items.0.a']) expect(html).toContain(`data-part="${key}"`);
  });
});

describe('the rows the inspector offers', () => {
  it('are all drawn and clickable', () => {
    const url = 'https://example.com/a.png';
    const blocks: [MiniApp['blocks'][number], string[]][] = [
      [{ id: 'a', type: 'faq', items: [{ q: 'Q', a: 'A' }] }, ['card', 'q', 'a']],
      [{ id: 'b', type: 'list', items: [{ emoji: '⚡', title: 'T', text: 'X' }] }, ['emoji', 'title', 'text']],
      [{ id: 'c', type: 'reviews', items: [{ name: 'N', text: 'T', rating: 4 }] }, ['card', 'stars', 'text', 'name']],
      [{ id: 'd', type: 'rows', rows: [{ label: 'L', value: 'V' }] }, ['label', 'value']],
      [{ id: 'e', type: 'form', formName: 'F', submitLabel: 'S', fields: [{ name: 'a', label: 'A', type: 'text' }] }, ['label', 'input']],
      [{ id: 'f', type: 'gallery', images: [{ url, caption: 'C' }] }, ['picture', 'caption']],
    ];
    for (const [block, fields] of blocks) {
      const group = BLOCK_ROWS[block.type]!;
      expect(group.parts.map((p) => p.key), block.type).toEqual(fields);
      const html = renderToStaticMarkup(
        <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
      );
      for (const field of fields) expect(html, `${block.type} › ${field}`).toContain(`data-part="${group.array}.0.${field}"`);
    }
  });
  it('lets contact details be clicked', () => {
    const html = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [{ id: 'c', type: 'contact', phone: '+1 555', email: 'a@b.co', address: 'Main St', hours: '9-5' }] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
    );
    for (const key of ['phone', 'email', 'address', 'hours']) expect(html).toContain(`data-part="${key}"`);
  });
});

describe('extra fields of a list', () => {
  const list = (styles?: Record<string, object>): MiniApp['blocks'] => [
    {
      id: 'l',
      type: 'list',
      fields: [{ key: 'f1', label: 'Price' }, { key: 'f2', label: 'Duration' }],
      items: [
        { title: 'Haircut', values: { f1: '25 €', f2: '45 min' } },
        { title: 'Beard', values: { f1: '12 €' } },
        { title: 'Shave' },
      ],
      styles: styles as never,
    },
  ];
  it('shows each point its own values, and nothing for an empty one', () => {
    const html = render(list());
    expect(html).toContain('25 €');
    expect(html).toContain('45 min');
    expect(html).toContain('12 €');
    expect(html.match(/Price/g)).toHaveLength(2);
    expect(html.match(/Duration/g)).toHaveLength(1);
  });
  it('styles an extra field in one point or in all of them', () => {
    const html = render(list({ 'items.f1': { color: '#aa0000' }, 'items.0.f1': { color: '#00aa00' } }));
    expect(html.match(/color:#aa0000/g)).toHaveLength(1);
    expect(html.match(/color:#00aa00/g)).toHaveLength(1);
  });
  it('can click an extra field in the preview', () => {
    const html = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: list() }} stats={stats} handlers={handlers} onSelect={() => {}} />,
    );
    expect(html).toContain('data-part="items.0.f1"');
    expect(html).toContain('data-part="items.1.f1"');
    expect(html).not.toContain('data-part="items.1.f2"');
  });
});

describe('selecting several blocks', () => {
  const blocks: MiniApp['blocks'] = [
    { id: 'a', type: 'text', text: 'A' },
    { id: 'b', type: 'text', text: 'B' },
    { id: 'c', type: 'text', text: 'C' },
  ];
  const controls = { insert: () => {}, move: () => {}, duplicate: () => {}, remove: () => {}, resize: () => {} };
  const preview = (props: object) =>
    renderToStaticMarkup(<AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks }} stats={stats} handlers={handlers} onSelect={() => {}} controls={controls} {...props} />);
  it('outlines every selected block', () => {
    const html = preview({ selectedId: 'a', alsoSelected: ['c'] });
    expect(html.match(/outline-sky-500/g)).toHaveLength(2);
  });
  it('shows the resize handles and the toolbar for a single block only', () => {
    expect(preview({ selectedId: 'a' })).toContain('Drag to change the width');
    expect(preview({ selectedId: 'a', alsoSelected: ['c'] })).not.toContain('Drag to change the width');
  });
});

describe('moving blocks to another page', () => {
  const app: MiniApp = {
    version: 1,
    buttonText: 'Open',
    accent: '#112233',
    blocks: [{ id: 'a', type: 'text', text: 'A' }],
    pages: [{ id: 'p', title: 'Prices', blocks: [] }],
    nav: 'tabs',
  };
  it('lets the app tabs take a dropped block in the builder, and not for visitors', () => {
    const builder = renderToStaticMarkup(<AppRenderer app={app} stats={stats} handlers={handlers} onSelect={() => {}} />);
    expect(builder).toContain('data-drop-page="p"');
    expect(builder).toContain('data-drop-page="home"');
    expect(renderToStaticMarkup(<AppRenderer app={app} stats={stats} handlers={handlers} />)).not.toContain('data-drop-page');
  });
});

describe('the menu button', () => {
  const app: MiniApp = {
    version: 1,
    buttonText: 'Open',
    accent: '#112233',
    blocks: [{ id: 'a', type: 'text', text: 'A' }],
    pages: [{ id: 'p', title: 'Prices', blocks: [] }],
  };
  const html = (patch: Partial<MiniApp>) => renderToStaticMarkup(<AppRenderer app={{ ...app, ...patch }} stats={stats} handlers={handlers} />);
  const barFirst = (markup: string) => markup.indexOf('aria-label="Menu"') < markup.indexOf('Home');

  it('sits left in the bar by default, with the page name after it', () => {
    expect(barFirst(html({}))).toBe(true);
  });
  it('can move to the right of the bar, after the page name', () => {
    const markup = html({ menuPos: 'right' });
    expect(barFirst(markup)).toBe(false);
    expect(markup).toContain('ml-auto');
  });
  it('can sit in the middle of the bar', () => {
    expect(html({ menuPos: 'center' })).toContain('grid-cols-[1fr_auto_1fr]');
  });
  it('can float in a corner without a bar', () => {
    for (const [pos, edge, side] of [['top-left', 'top-3', 'left-3'], ['top-right', 'top-3', 'right-3'], ['bottom-left', 'bottom-3', 'left-3'], ['bottom-right', 'bottom-3', 'right-3']] as const) {
      const markup = html({ menuPos: pos });
      expect(markup).not.toContain('border-b');
      expect(markup).toContain(`rounded-full shadow-lg ${edge} ${side}`);
    }
  });
  it('wears the look it was given, including its own emoji', () => {
    const markup = html({ menuStyle: { bg: '#ff0000', color: '#00ff00', radius: 4, emoji: '🍔' } });
    expect(markup).toContain('background:#ff0000');
    expect(markup).toContain('color:#00ff00');
    expect(markup).toContain('🍔');
  });
  it('has no menu button with a single page or with tabs', () => {
    expect(renderToStaticMarkup(<AppRenderer app={{ ...app, pages: undefined, menuPos: 'top-right' }} stats={stats} handlers={handlers} />)).not.toContain('aria-label="Menu"');
    expect(html({ nav: 'tabs', menuPos: 'top-right' })).not.toContain('aria-label="Menu"');
  });
});

describe('the app theme', () => {
  const base: MiniApp = { version: 1, buttonText: 'Open', accent: '#112233', blocks: [{ id: 't', type: 'text', text: 'Hello' }] };
  const html = (theme: MiniApp['theme']) => renderToStaticMarkup(<AppRenderer app={{ ...base, theme }} stats={stats} handlers={handlers} />);

  it('looks the same as before without a theme', () => {
    const plain = html(undefined);
    // The app reads Telegram's colours, but sets none of them itself
    expect(plain).not.toContain('--tg-theme-bg-color:');
    expect(plain).not.toContain('--tg-theme-text-color:');
    expect(plain).not.toContain('app-corners');
  });
  it("sets the page's colours, font and corners for everything inside", () => {
    const themed = html({ bg: '#111111', text: '#fafafa', card: '#1f1f1f', hint: '#a3a3a3', font: 'mono', corners: 'sharp' });
    expect(themed).toContain('--tg-theme-bg-color:#111111');
    expect(themed).toContain('--tg-theme-text-color:#fafafa');
    expect(themed).toContain('--tg-theme-secondary-bg-color:#1f1f1f');
    expect(themed).toContain('--tg-theme-hint-color:#a3a3a3');
    expect(themed).toContain('Roboto Mono');
    expect(themed).toContain('app-corners-sharp');
  });
  it('keeps what a block sets for itself on top of the theme', () => {
    const own = renderToStaticMarkup(
      <AppRenderer app={{ ...base, theme: { text: '#fafafa', font: 'mono' }, blocks: [{ id: 't', type: 'text', text: 'Hello', styles: { text: { color: '#ff0000', font: 'serif' } } }] }} stats={stats} handlers={handlers} />,
    );
    expect(own).toMatch(/Lora[^"]*[^>]*>Hello|color:#ff0000/);
    expect(own).toContain('color:#ff0000');
  });
});

describe('the booking block', () => {
  const booking: Extract<MiniApp['blocks'][number], { type: 'booking' }> = {
    id: 'bk',
    type: 'booking',
    title: 'Book a visit',
    formName: 'Bookings',
    services: [
      { name: 'Haircut', price: '20 €', minutes: 45 },
      { name: 'Beard', minutes: 15 },
    ],
    days: [1, 2, 3, 4, 5],
    opens: '09:00',
    closes: '17:00',
    daysAhead: 14,
    utcOffset: 0,
  };

  it('shows the services with their length and the days to pick from, but no times until a day is chosen', () => {
    const html = render([booking]);
    expect(html).toContain('Book a visit');
    expect(html).toContain('Haircut');
    expect(html).toContain('20 € · 45 min');
    expect(html).toContain('15 min');
    expect(html).not.toContain('09:00');
    // One button per service and per open day, and the book button waits until everything is picked
    const buttons = html.match(/aria-pressed/g)?.length ?? 0;
    expect(buttons).toBeGreaterThanOrEqual(2 + 10);
    expect(buttons).toBeLessThanOrEqual(2 + 14);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Book<\/button>/);
  });

  it("uses the block's own button text and accent colour", () => {
    const html = render([{ ...booking, submitLabel: 'Reserve' }]);
    expect(html).toContain('Reserve');
    expect(html).toContain('background:#112233');
  });

  it('shows the services of the Price list it is linked to, and follows it when it changes', () => {
    const prices = (value: string): MiniApp['blocks'][number] => ({ id: 'p', type: 'rows', rows: [{ label: 'Fade', value }] });
    const html = render([prices('25 € · 60 min'), { ...booking, servicesFrom: 'p' }]);
    expect(html).toContain('Fade');
    expect(html).toContain('25 € · 60 min');
    expect(html).not.toContain('Beard'); // the block's own list is not used while it is linked
    expect(render([prices('30 € · 75 min'), { ...booking, servicesFrom: 'p' }])).toContain('30 € · 75 min');
    // A link to a block that is not there falls back to the block's own services
    expect(render([{ ...booking, servicesFrom: 'gone' }])).toContain('Beard');
  });

  it('lets every part be clicked and styled in the builder', () => {
    const html = renderToStaticMarkup(
      <AppRenderer app={{ version: 1, buttonText: 'Open', accent: '#112233', blocks: [{ ...booking, styles: { chip: { radius: 0 }, submit: { bg: '#ff0000' }, title: { color: '#00ff00' } } }] }} stats={stats} handlers={handlers} onSelect={() => {}} />,
    );
    for (const part of ['title', 'chip', 'submit']) expect(html).toContain(`data-part="${part}"`);
    expect(html).toContain('border-radius:0');
    expect(html).toContain('background:#ff0000');
  });
});
