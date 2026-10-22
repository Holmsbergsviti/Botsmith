import { describe, expect, it } from 'vitest';
import type { AppBlock } from '@hob/flow';
import { copyToClipboard, readClipboard } from './blockClipboard';

const memory = (initial?: string) => {
  let value = initial ?? null;
  return { getItem: () => value, setItem: (_: string, v: string) => void (value = v) };
};
const text: AppBlock = { id: 'a', type: 'text', text: 'Hello', styles: { block: { color: '#ff0000' } } };

describe('block clipboard', () => {
  it('gives back what was copied, styles included', () => {
    const store = memory();
    copyToClipboard([text], store);
    expect(readClipboard(store)).toEqual([text]);
  });
  it('is empty when nothing was copied or storage is off', () => {
    expect(readClipboard(memory())).toEqual([]);
    expect(readClipboard(null)).toEqual([]);
    expect(() => copyToClipboard([text], null)).not.toThrow();
  });
  it('leaves out anything that is not a valid block, and survives junk', () => {
    expect(readClipboard(memory(JSON.stringify([text, { id: 'x', type: 'nope' }, 7])))).toEqual([text]);
    expect(readClipboard(memory('not json'))).toEqual([]);
    expect(readClipboard(memory('{"a":1}'))).toEqual([]);
  });
  it('keeps going when the store refuses to save', () => {
    expect(() => copyToClipboard([text], { getItem: () => null, setItem: () => { throw new Error('full'); } })).not.toThrow();
  });
});
