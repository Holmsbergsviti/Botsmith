import { describe, expect, it } from 'vitest';
import { hasPickableParts, partInfo } from './parts';

describe('partInfo', () => {
  it('finds the parts of a block', () => {
    expect(partInfo('header', 'title')).toMatchObject({ key: 'title', kind: 'text' });
    expect(partInfo('header', 'nope')).toBeUndefined();
  });
  it('finds a field of one row and of every row', () => {
    expect(partInfo('faq', 'items.2.q')).toMatchObject({ kind: 'text', row: { array: 'items', index: 2, noun: 'Question' } });
    expect(partInfo('faq', 'items.q')).toMatchObject({ kind: 'text', row: { array: 'items', index: undefined } });
    expect(partInfo('form', 'fields.0.input')).toMatchObject({ kind: 'box', row: { array: 'fields', index: 0 } });
    expect(partInfo('gallery', 'images.1.picture')).toMatchObject({ kind: 'picture' });
  });
  it('refuses keys that belong to another block or do not exist', () => {
    expect(partInfo('faq', 'rows.0.label')).toBeUndefined();
    expect(partInfo('faq', 'items.0.nope')).toBeUndefined();
    expect(partInfo('text', 'items.0.q')).toBeUndefined();
  });
});

describe('hasPickableParts', () => {
  it('is false for blocks with a single part, true for blocks with several or with rows', () => {
    expect(hasPickableParts('text')).toBe(false);
    expect(hasPickableParts('button')).toBe(false);
    expect(hasPickableParts('video')).toBe(false);
    expect(hasPickableParts('header')).toBe(true);
    expect(hasPickableParts('faq')).toBe(true);
    expect(hasPickableParts('gallery')).toBe(true);
  });
});
