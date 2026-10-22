import { describe, expect, it } from 'vitest';
import { BLOCK_PART, partStyle, type AppBlock } from '@hob/flow';
import { applyTargets, withAnimationOf, withFontOf, withLookOf } from './applyScope';

const text = (id: string, extra: Partial<AppBlock> = {}): AppBlock => ({ id, type: 'text', text: id, ...extra }) as AppBlock;
const button = (id: string): AppBlock => ({ id, type: 'button', label: id, action: 'close' });
const app = { blocks: [text('a'), button('b')], pages: [{ id: 'p', title: 'P', blocks: [text('c'), button('d')] }] };

describe('applyTargets', () => {
  it('reaches every block of every page', () => {
    expect([...applyTargets(app, 'all', [], text('x'))].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('reaches the blocks of the same type, on every page', () => {
    expect([...applyTargets(app, 'type', [], button('x'))].sort()).toEqual(['b', 'd']);
  });
  it('reaches only the selected blocks', () => {
    expect([...applyTargets(app, 'selected', ['a', 'd'], text('x'))].sort()).toEqual(['a', 'd']);
  });
});

describe('the changes', () => {
  it('gives a block the animation of another, even none', () => {
    const fast = withAnimationOf({ anim: 'zoom', animSpeed: 'fast' })(text('a', { anim: 'fade', animDelay: 'long' }));
    expect(fast).toMatchObject({ anim: 'zoom', animSpeed: 'fast', animDelay: undefined });
    expect(withAnimationOf({})(text('a', { anim: 'fade' })).anim).toBeUndefined();
  });
  it('gives a block the look that is set, and keeps the rest of its own', () => {
    const styled = text('a', { styles: { block: { bg: '#ffffff', size: 20 } } });
    const next = withLookOf({ color: '#ff0000', size: 30 })(styled);
    expect(partStyle(next, BLOCK_PART)).toEqual({ bg: '#ffffff', size: 30, color: '#ff0000' });
  });
  it('can give just some settings of a look', () => {
    const next = withLookOf({ color: '#ff0000', size: 30, font: 'serif' }, ['font'])(text('a'));
    expect(partStyle(next, BLOCK_PART)).toEqual({ font: 'serif' });
  });
  it('changes nothing when the look has nothing set', () => {
    const block = text('a');
    expect(withLookOf(undefined)(block)).toBe(block);
    expect(withLookOf({ color: '#ff0000' }, ['font'])(block)).toBe(block);
  });
  it('gives the font, or takes it away', () => {
    const serif = text('a', { styles: { block: { font: 'serif', size: 20 } } });
    expect(partStyle(withFontOf({ font: 'mono' })(serif), BLOCK_PART)).toEqual({ font: 'mono', size: 20 });
    expect(partStyle(withFontOf(undefined)(serif), BLOCK_PART)).toEqual({ size: 20 });
  });
});
