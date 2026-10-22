import { describe, expect, it } from 'vitest';
import { HOME_PAGE, type AppBlock, allBlocks, appPages, appSchema, blockHeightPx, blockSpan, blockStart, centeredStart, heightPresetPx, menuPositions, copyBlocks, dropRowField, mapBlocks, moveBlocksToPage, parseRowPart, partStyle, reindexRows, resizeBlock, rowGroup, rowPart, stylePart, videoEmbedUrl, withPageBlocks } from './app';

describe('video links', () => {
  it('turns YouTube and Vimeo links into players', () => {
    expect(videoEmbedUrl('https://www.youtube.com/watch?v=abc123')).toBe('https://www.youtube.com/embed/abc123');
    expect(videoEmbedUrl('https://youtu.be/abc123')).toBe('https://www.youtube.com/embed/abc123');
    expect(videoEmbedUrl('https://youtube.com/shorts/xyz')).toBe('https://www.youtube.com/embed/xyz');
    expect(videoEmbedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
  });
  it('leaves direct files alone', () => {
    expect(videoEmbedUrl('https://example.com/clip.mp4')).toBeNull();
  });
});

describe('new app blocks', () => {
  const app = (block: unknown) => appSchema.safeParse({ version: 1, buttonText: 'Open', accent: '#112233', blocks: [block] });
  it('accepts valid blocks', () => {
    expect(app({ id: 'f', type: 'faq', items: [{ q: 'Open on Sunday?', a: 'Yes, 10 to 16.' }] }).success).toBe(true);
    expect(app({ id: 'c', type: 'countdown', label: 'Launch in', until: '2026-12-01T10:00:00.000Z' }).success).toBe(true);
    expect(app({ id: 'r', type: 'reviews', items: [{ name: 'Ana', text: 'Great!', rating: 5 }] }).success).toBe(true);
    expect(app({ id: 'l', type: 'mylist', list: 'Films' }).success).toBe(true);
  });
  it('rejects an empty contact card and bad ratings', () => {
    expect(app({ id: 'k', type: 'contact' }).success).toBe(false);
    expect(app({ id: 'r', type: 'reviews', items: [{ name: 'Ana', text: 'Hm', rating: 7 }] }).success).toBe(false);
    expect(app({ id: 'l', type: 'mylist', list: '  ' }).success).toBe(false);
  });

  it('lets every kind of block be resized, and rejects sizes that do not exist', () => {
    const base = { version: 1, buttonText: 'Open', accent: '#112233' };
    const block = { id: 'a', type: 'text', text: 'Hi' };
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, width: 'half', height: 'large' }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ id: 'd', type: 'divider', width: 'third' }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, width: 'wide' }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, height: 'tiny' }] }).success).toBe(false);
  });
});

describe('block position', () => {
  const base = { version: 1, buttonText: 'Open', accent: '#112233' };
  const block = { id: 'a', type: 'text', text: 'Hi', width: 'half' };
  it('accepts an old start column and rejects one off the grid', () => {
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 4 }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 0 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, col: 13 }] }).success).toBe(false);
  });
  it('keeps a block inside the row and ignores the column of a full-width one', () => {
    expect(blockStart({ width: 'half', col: 4 })).toBe(31);
    expect(blockStart({ width: 'half', col: 10 })).toBe(61);
    expect(blockStart({ width: 'half' })).toBeUndefined();
    expect(blockStart({ col: 3 })).toBeUndefined();
    expect(blockStart({ w: 50, x: 90 })).toBe(71);
  });
  it('centres any width on a whole column', () => {
    expect(centeredStart(40)).toBe(41);
    expect(centeredStart(60)).toBe(31);
    expect(centeredStart(80)).toBe(21);
    expect(centeredStart(45)).toBe(39);
  });
});

describe('free sizes', () => {
  const base = { version: 1, buttonText: 'Open', accent: '#112233' };
  const block = { id: 'a', type: 'text', text: 'Hi' };
  it('takes any width, start and height within range', () => {
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, w: 47, x: 13, h: 133 }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, w: 5 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, w: 121 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, x: 0 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, h: 10 }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, w: 40.5 }] }).success).toBe(false);
  });
  it('reads the old preset sizes as before', () => {
    expect(blockSpan({})).toBe(120);
    expect(blockSpan({ width: 'twothirds' })).toBe(80);
    expect(blockSpan({ w: 55, width: 'half' })).toBe(55);
    expect(blockHeightPx({ type: 'image', height: 'medium' })).toBe(176);
    expect(blockHeightPx({ type: 'text', height: 'medium' })).toBe(160);
    expect(blockHeightPx({ h: 200, height: 'small' })).toBe(200);
    expect(blockHeightPx({})).toBeUndefined();
    expect(heightPresetPx({ type: 'video' }, 'large')).toBe(288);
    expect(heightPresetPx({ type: 'form' }, 'large')).toBe(256);
  });

  it('turns the old presets into exact sizes when a block is resized', () => {
    const old = { type: 'text', width: 'half' as const, col: 4, height: 'small' as const };
    expect(resizeBlock(old, { h: 200 })).toMatchObject({ w: 60, x: 31, h: 200, width: undefined, col: undefined, height: undefined });
    expect(resizeBlock(old, {})).toMatchObject({ w: 60, x: 31, h: 96 });
  });
  it('keeps a resized block inside the page and inside the limits', () => {
    expect(resizeBlock({}, { w: 50, x: 100 })).toMatchObject({ w: 50, x: 71 });
    expect(resizeBlock({}, { w: 2 })).toMatchObject({ w: 12 });
    expect(resizeBlock({ w: 50, x: 20 }, { w: 120 })).toMatchObject({ w: undefined, x: undefined });
    expect(resizeBlock({ w: 50, x: 20 }, { x: undefined })).toMatchObject({ w: 50, x: undefined });
    expect(resizeBlock({}, { h: 5 }).h).toBe(24);
    expect(resizeBlock({}, { h: 5000 }).h).toBe(1200);
    expect(resizeBlock({ h: 200 }, { h: undefined }).h).toBeUndefined();
  });
});

describe('app pages', () => {
  const text = (id: string) => ({ id, type: 'text' as const, text: 'Hi' });
  const base = { version: 1 as const, buttonText: 'Open', accent: '#112233' };
  const multi = { ...base, blocks: [text('a')], pages: [{ id: 'p1', title: 'Prices', icon: '💰', blocks: [text('b')] }], nav: 'tabs' as const };

  it('accepts an app with pages and still accepts one without', () => {
    expect(appSchema.safeParse(multi).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [text('a')] }).success).toBe(true);
  });
  it('keeps where the menu button sits and how it looks, and rejects what it does not know', () => {
    const parsed = appSchema.parse({ ...multi, nav: 'menu', menuPos: 'bottom-right', menuStyle: { bg: '#ff0000', emoji: '🍔', iconSize: 28 } });
    expect(parsed.menuPos).toBe('bottom-right');
    expect(parsed.menuStyle).toEqual({ bg: '#ff0000', emoji: '🍔', iconSize: 28 });
    for (const pos of menuPositions) expect(appSchema.safeParse({ ...multi, menuPos: pos }).success).toBe(true);
    expect(appSchema.parse({ ...multi, menuListStyle: { bg: '#fafafa', radius: 20, font: 'serif' } }).menuListStyle).toEqual({ bg: '#fafafa', radius: 20, font: 'serif' });
    expect(appSchema.safeParse({ ...multi, menuListStyle: { radius: 99 } }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, menuPos: 'middle' }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, menuStyle: { bg: 'red' } }).success).toBe(false);
  });
  it('keeps the app theme, and rejects colours and corners it does not know', () => {
    const theme = { bg: '#111111', text: '#fafafa', hint: '#a3a3a3', card: '#1f1f1f', font: 'serif', corners: 'round' };
    expect(appSchema.parse({ ...multi, theme }).theme).toEqual(theme);
    expect(appSchema.parse({ ...multi }).theme).toBeUndefined();
    expect(appSchema.safeParse({ ...multi, theme: { bg: 'black' } }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, theme: { corners: 'pointy' } }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, theme: { font: 'comic' } }).success).toBe(false);
  });
  it('rejects an unknown menu style, too many pages and clashing ids', () => {
    expect(appSchema.safeParse({ ...multi, nav: 'drawer' }).success).toBe(false);
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, title: 'P', blocks: [] }));
    expect(appSchema.safeParse({ ...multi, pages: many }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, pages: [{ id: 'p1', title: 'P', blocks: [text('a')] }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...multi, pages: [{ id: HOME_PAGE, title: 'P', blocks: [] }] }).success).toBe(false);
  });
  it('lists the home page first and finds blocks on every page', () => {
    expect(appPages(multi).map((p) => [p.id, p.title])).toEqual([[HOME_PAGE, 'Home'], ['p1', 'Prices']]);
    expect(appPages({ ...multi, homeTitle: 'Start' })[0]!.title).toBe('Start');
    expect(allBlocks(multi).map((b) => b.id)).toEqual(['a', 'b']);
  });
  it('changes the blocks of one page only', () => {
    const next = withPageBlocks(multi, 'p1', (blocks) => [...blocks, text('c')]);
    expect(next.pages![0]!.blocks.map((b) => b.id)).toEqual(['b', 'c']);
    expect(next.blocks.map((b) => b.id)).toEqual(['a']);
    expect(withPageBlocks(multi, HOME_PAGE, () => []).blocks).toEqual([]);
    expect(withPageBlocks(multi, 'gone', () => []).blocks).toEqual([]);
  });
  it('lets a button go to a page', () => {
    const button = { id: 'g', type: 'button', label: 'Prices', action: 'page', page: 'p1' };
    expect(appSchema.safeParse({ ...multi, blocks: [button] }).success).toBe(true);
  });
});

describe('animations', () => {
  const base = { version: 1 as const, buttonText: 'Open', accent: '#112233' };
  const block = { id: 'a', type: 'text' as const, text: 'Hi' };
  it('accepts an animation, its speed and delay, and a page transition', () => {
    expect(appSchema.safeParse({ ...base, transition: 'slide', blocks: [{ ...block, anim: 'up', animSpeed: 'slow', animDelay: 'long' }] }).success).toBe(true);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, anim: 'pulse' }] }).success).toBe(true);
  });
  it('rejects ones that do not exist', () => {
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, anim: 'spin' }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, animSpeed: 'warp' }] }).success).toBe(false);
    expect(appSchema.safeParse({ ...base, transition: 'flip', blocks: [block] }).success).toBe(false);
  });
});

describe('looks', () => {
  const base = { version: 1, buttonText: 'Open', accent: '#112233' };
  const block = { id: 'b', type: 'button', label: 'Go', action: 'close' };
  it('accepts styles for a block and its parts', () => {
    const styles = { block: { bg: '#ffffff', radius: 12, shadow: 'soft' }, button: { color: '#ff0000', font: 'serif', emoji: '🎬', borderWidth: 2, borderColor: '#000000' } };
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, styles }] }).success).toBe(true);
  });
  it('rejects colours, sizes and fonts that do not exist', () => {
    const bad = (style: unknown) => appSchema.safeParse({ ...base, blocks: [{ ...block, styles: { button: style } }] }).success;
    expect(bad({ color: 'red' })).toBe(false);
    expect(bad({ size: 5 })).toBe(false);
    expect(bad({ size: 200 })).toBe(false);
    expect(bad({ font: 'comic' })).toBe(false);
    expect(bad({ radius: -1 })).toBe(false);
    expect(bad({ imageUrl: 'not a url' })).toBe(false);
  });
  it('limits how many parts one block can style', () => {
    const many = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`part${i}`, { size: 14 }]));
    expect(appSchema.safeParse({ ...base, blocks: [{ ...block, styles: many }] }).success).toBe(false);
  });
  it('sets, merges and removes a part style, dropping what is left empty', () => {
    const one = stylePart({ id: 'b' }, 'button', { color: '#ff0000', size: 20 });
    expect(partStyle(one, 'button')).toEqual({ color: '#ff0000', size: 20 });
    const two = stylePart(one, 'button', { size: undefined, italic: true });
    expect(partStyle(two, 'button')).toEqual({ color: '#ff0000', italic: true });
    const other = stylePart(two, 'block', { bg: '#ffffff' });
    expect(Object.keys(other.styles ?? {})).toEqual(['button', 'block']);
    const gone = stylePart(stylePart(other, 'button', { color: undefined, italic: undefined }), 'block', { bg: undefined });
    expect(gone.styles).toBeUndefined();
  });
});

describe('styles of rows', () => {
  it('names rows and groups of rows, and reads the names back', () => {
    expect(rowPart('items', 2, 'q')).toBe('items.2.q');
    expect(rowGroup('items', 'q')).toBe('items.q');
    expect(parseRowPart('items.2.q')).toEqual({ array: 'items', index: 2, field: 'q' });
    expect(parseRowPart('items.q')).toEqual({ array: 'items', field: 'q' });
    expect(parseRowPart('title')).toBeNull();
    expect(parseRowPart('block')).toBeNull();
  });
  const styles = { 'items.0.q': { size: 20 }, 'items.1.q': { size: 30 }, 'items.2.a': { italic: true }, 'items.q': { color: '#ff0000' }, title: { size: 40 } } as never;
  const block = { styles };
  it('moves row styles with their rows, and leaves the rest alone', () => {
    // The first row moved to the end
    const moved = reindexRows(block, 'items', (i) => (i === 0 ? 2 : i - 1));
    expect(Object.keys(moved.styles ?? {}).sort()).toEqual(['items.0.q', 'items.1.a', 'items.2.q', 'items.q', 'title']);
    expect((moved.styles as never as Record<string, { size?: number }>)['items.2.q']?.size).toBe(20);
    expect((moved.styles as never as Record<string, { size?: number }>)['items.0.q']?.size).toBe(30);
  });
  it('drops the style of a removed row and shifts the ones after it', () => {
    const removed = reindexRows(block, 'items', (i) => (i === 1 ? null : i > 1 ? i - 1 : i));
    expect(Object.keys(removed.styles ?? {}).sort()).toEqual(['items.0.q', 'items.1.a', 'items.q', 'title']);
  });
  it('only touches the list asked for, and does nothing without a change', () => {
    expect(reindexRows(block, 'rows', () => null)).toBe(block);
    expect(reindexRows(block, 'items', undefined)).toBe(block);
    expect(reindexRows({}, 'items', () => null)).toEqual({});
  });
  it('clears styles when the last row style goes', () => {
    expect(reindexRows({ styles: { 'items.0.q': { size: 20 } } }, 'items', () => null).styles).toBeUndefined();
  });
});

describe('extra fields of a list', () => {
  const base = { version: 1, buttonText: 'Open', accent: '#112233' };
  const list = (extra: object) => appSchema.safeParse({ ...base, blocks: [{ id: 'l', type: 'list', items: [{ title: 'Haircut' }], ...extra }] });
  it('accepts fields and the values points give them', () => {
    expect(list({ fields: [{ key: 'f1', label: 'Price' }, { key: 'f2', label: 'Duration' }], items: [{ title: 'Haircut', values: { f1: '25 €', f2: '45 min' } }] }).success).toBe(true);
  });
  it('rejects bad keys, too many fields, empty labels and repeated keys', () => {
    expect(list({ fields: [{ key: 'price', label: 'Price' }] }).success).toBe(false);
    expect(list({ fields: [{ key: 'f1', label: '' }] }).success).toBe(false);
    expect(list({ fields: Array.from({ length: 9 }, (_, i) => ({ key: `f${i + 1}`, label: 'X' })) }).success).toBe(false);
    expect(list({ items: [{ title: 'A', values: { oops: 'x' } }] }).success).toBe(false);
    expect(list({ fields: [{ key: 'f1', label: 'A' }, { key: 'f1', label: 'B' }] }).success).toBe(false);
  });
  it('names the styles of a custom field like any other row field', () => {
    expect(parseRowPart('items.1.f2')).toEqual({ array: 'items', index: 1, field: 'f2' });
    expect(parseRowPart('items.f2')).toEqual({ array: 'items', field: 'f2' });
  });
  it('drops the styles of a removed field and no others', () => {
    const block = { styles: { 'items.0.f1': { size: 12 }, 'items.1.f1': { size: 14 }, 'items.f1': { size: 16 }, 'items.0.f2': { size: 18 }, 'items.0.title': { size: 20 } } };
    expect(Object.keys(dropRowField(block, 'items', 'f1').styles ?? {}).sort()).toEqual(['items.0.f2', 'items.0.title']);
    expect(dropRowField(block, 'items', 'f9')).toBe(block);
    expect(dropRowField({ styles: { 'items.f1': { size: 1 } } }, 'items', 'f1').styles).toBeUndefined();
  });
});

describe('working with blocks across pages', () => {
  const text = (id: string): AppBlock => ({ id, type: 'text', text: id });
  const app = {
    blocks: [text('a'), text('b')],
    pages: [{ id: 'p1', title: 'One', blocks: [text('c')] }, { id: 'p2', title: 'Two', blocks: [] }],
  };
  const ids = (blocks: AppBlock[]) => blocks.map((b) => b.id);
  it('runs every block of every page through a function', () => {
    const seen: string[] = [];
    mapBlocks(app, (b) => (seen.push(b.id), b));
    expect(seen).toEqual(['a', 'b', 'c']);
    const styled = mapBlocks(app, (b) => ({ ...b, anim: 'fade' as const }));
    expect(styled.pages?.[0]?.blocks[0]?.anim).toBe('fade');
    expect(app.blocks[0]?.anim).toBeUndefined();
  });
  it('moves a block to the end of another page, from any page', () => {
    const moved = moveBlocksToPage(app, ['a'], 'p1');
    expect(ids(moved.blocks)).toEqual(['b']);
    expect(ids(moved.pages![0]!.blocks)).toEqual(['c', 'a']);
    const home = moveBlocksToPage(app, ['c'], 'home');
    expect(ids(home.blocks)).toEqual(['a', 'b', 'c']);
    expect(ids(home.pages![0]!.blocks)).toEqual([]);
  });
  it('moves several at once, in the order they had', () => {
    const moved = moveBlocksToPage(app, ['c', 'b', 'a'], 'p2');
    expect(ids(moved.pages![1]!.blocks)).toEqual(['a', 'b', 'c']);
    expect(ids(moved.blocks)).toEqual([]);
  });
  it('leaves things alone when there is nothing to move or nowhere to move to', () => {
    expect(moveBlocksToPage(app, ['a'], 'nope')).toBe(app);
    expect(moveBlocksToPage(app, ['a'], 'home')).toBe(app);
    expect(moveBlocksToPage(app, ['zzz'], 'p1')).toBe(app);
  });
  it('copies blocks with new ids that clash with nothing', () => {
    let n = 0;
    const copies = copyBlocks([text('a'), text('b')], app, () => (n++ < 2 ? 'a' : `new${n}`));
    expect(ids(copies)).toEqual(['new3', 'new4']);
    expect(copies[0]).not.toBe(app.blocks[0]);
  });
  it('sends a pasted button home when its page is not in the app', () => {
    const go: AppBlock = { id: 'g', type: 'button', label: 'Go', action: 'page', page: 'missing' };
    const stay: AppBlock = { id: 'h', type: 'button', label: 'Go', action: 'page', page: 'p1' };
    const [a, b] = copyBlocks([go, stay], app, (() => { let i = 0; return () => `x${i++}`; })());
    expect(a).toMatchObject({ page: 'home' });
    expect(b).toMatchObject({ page: 'p1' });
  });
});
