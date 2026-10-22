import { describe, expect, it } from 'vitest';
import type { AppBlock } from '@hob/flow';
import { hasPickableParts, partInfo, rowGroupOf } from './parts';

const faq: AppBlock = { id: 'q', type: 'faq', items: [{ q: 'Q', a: 'A' }] };

describe('partInfo', () => {
  it('finds the parts of a block', () => {
    expect(partInfo({ id: 'h', type: 'header', title: 'T' }, 'title')).toMatchObject({ key: 'title', kind: 'text' });
    expect(partInfo({ id: 'h', type: 'header', title: 'T' }, 'nope')).toBeUndefined();
  });
  it('finds a field of one row and of every row', () => {
    expect(partInfo(faq, 'items.2.q')).toMatchObject({ kind: 'text', row: { array: 'items', index: 2, noun: 'Question' } });
    expect(partInfo(faq, 'items.q')).toMatchObject({ kind: 'text', row: { array: 'items', index: undefined } });
    expect(partInfo({ id: 'f', type: 'form', formName: 'F', submitLabel: 'S', fields: [{ name: 'a', label: 'A', type: 'text' }] }, 'fields.0.input')).toMatchObject({ kind: 'box', row: { array: 'fields', index: 0 } });
    expect(partInfo({ id: 'g', type: 'gallery', images: [{ url: 'https://example.com/a.png' }] }, 'images.1.picture')).toMatchObject({ kind: 'picture' });
  });
  it('refuses keys that belong to another block or do not exist', () => {
    expect(partInfo(faq, 'rows.0.label')).toBeUndefined();
    expect(partInfo(faq, 'items.0.nope')).toBeUndefined();
    expect(partInfo({ id: 't', type: 'text', text: 'T' }, 'items.0.q')).toBeUndefined();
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

describe('the extra fields of a list', () => {
  const list: AppBlock = { id: 'l', type: 'list', fields: [{ key: 'f1', label: 'Price' }, { key: 'f2', label: 'Duration' }], items: [{ title: 'Haircut' }] };
  it('are parts of every point', () => {
    expect(rowGroupOf(list)?.parts.map((p) => p.key)).toEqual(['emoji', 'title', 'text', 'f1', 'f2']);
    expect(partInfo(list, 'items.0.f2')).toMatchObject({ label: 'Duration', kind: 'text', row: { array: 'items', index: 0 } });
    expect(partInfo(list, 'items.f1')).toMatchObject({ label: 'Price', row: { index: undefined } });
  });
  it('are not there when the list has none, or after one is removed', () => {
    const plain: AppBlock = { id: 'l', type: 'list', items: [{ title: 'A' }] };
    expect(rowGroupOf(plain)?.parts.map((p) => p.key)).toEqual(['emoji', 'title', 'text']);
    expect(partInfo(plain, 'items.0.f1')).toBeUndefined();
  });
});
