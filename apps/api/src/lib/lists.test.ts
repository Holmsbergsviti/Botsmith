import { describe, expect, it } from 'vitest';
import { cleanText, decodePrompt, encodePrompt, renderList } from './lists';

const items = [
  { id: 'a1', text: 'Alien', done: false },
  { id: 'b2', text: 'Heat', done: true },
];

describe('renderList', () => {
  it('numbers the items and marks the ticked ones', () => {
    const msg = renderList(items, 2, { nodeId: 'show', title: 'Films' });
    expect(msg.text).toBe('Films\n\n1. ▫️ Alien\n2. ✅ Heat');
  });

  it('puts one row of buttons under each item, and ➕ last', () => {
    const buttons = renderList(items, 2, { nodeId: 'show' }).buttons!;
    // First item: tick, edit, remove (it cannot move up); second adds ⬆️ and shows "untick"
    expect(buttons.filter((b) => b.row === 1).map((b) => b.data)).toEqual(['ls:t:a1', 'ls:e:a1', 'ls:d:a1']);
    expect(buttons.filter((b) => b.row === 2).map((b) => b.data)).toEqual(['ls:t:b2', 'ls:e:b2', 'ls:d:b2', 'ls:u:b2']);
    expect(buttons.filter((b) => b.row === 2)[0]!.label).toBe('↩️ 2');
    expect(buttons[buttons.length - 1]).toEqual({ label: '➕', data: 'ls:a:show', row: 0 });
  });

  it('says so when the list is empty, and still offers ➕', () => {
    const msg = renderList([], 0, { nodeId: 'show', emptyText: 'No films yet' });
    expect(msg.text).toBe('Your list\n\nNo films yet');
    expect(msg.buttons).toHaveLength(1);
  });

  it('keeps every callback within Telegram\'s 64 bytes', () => {
    const long = [{ id: 'c'.repeat(25), text: 'x', done: false }];
    for (const b of renderList(long, 1, { nodeId: 'n'.repeat(24) }).buttons!) expect(Buffer.byteLength(b.data!)).toBeLessThanOrEqual(64);
  });

  it('mentions how many more there are beyond the ones shown', () => {
    expect(renderList(items, 14, { nodeId: 's' }).text).toMatch(/… 12$/);
  });
});

describe('prompts', () => {
  it('round-trips what the person was asked for', () => {
    expect(decodePrompt(encodePrompt({ mode: 'add', nodeId: 'show' }, 1000), 2000)).toEqual({ mode: 'add', nodeId: 'show' });
    expect(decodePrompt(encodePrompt({ mode: 'edit', itemId: 'a1' }, 1000), 2000)).toEqual({ mode: 'edit', itemId: 'a1' });
  });

  it('forgets a question after ten minutes, and ignores junk', () => {
    expect(decodePrompt(encodePrompt({ mode: 'add', nodeId: 'show' }, 0), 11 * 60_000)).toBeNull();
    expect(decodePrompt(undefined)).toBeNull();
    expect(decodePrompt('nonsense')).toBeNull();
  });
});

describe('cleanText', () => {
  it('trims, squeezes spaces and limits the length', () => {
    expect(cleanText('  The   Thing \n 1982 ')).toBe('The Thing 1982');
    expect(cleanText('x'.repeat(900))).toHaveLength(500);
  });
});
