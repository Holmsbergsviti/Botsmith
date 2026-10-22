import { describe, expect, it } from 'vitest';
import type { AppBlock } from '@hob/flow';
import { barWidth, saleName } from './analytics';

const product = { id: 'p1', type: 'product', title: 'Hair oil' } as unknown as AppBlock;
const text = { id: 't1', type: 'text', text: 'Hi' } as unknown as AppBlock;

describe('saleName', () => {
  it('names a Mini App product from the app', () => {
    expect(saleName('app:p1', () => 'flow', [text, product])).toBe('Hair oil');
  });

  it('names a flow payment from the flow', () => {
    expect(saleName('node-7', (id) => (id === 'node-7' ? 'Pay 50' : undefined), [product])).toBe('Pay 50');
  });

  it('gives nothing for a product or block that was deleted, or an app block that is not a product', () => {
    expect(saleName('app:gone', () => 'flow', [product])).toBeUndefined();
    expect(saleName('app:t1', () => 'flow', [text])).toBeUndefined();
    expect(saleName('node-9', () => undefined, [])).toBeUndefined();
  });
});

describe('barWidth', () => {
  it('scales to the longest bar and keeps a small value visible', () => {
    expect(barWidth(5, 10)).toBe('50%');
    expect(barWidth(1, 1000)).toBe('3%');
    expect(barWidth(0, 10)).toBe('0%');
    expect(barWidth(0, 0)).toBe('0%');
  });
});
