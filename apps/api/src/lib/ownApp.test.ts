import { describe, expect, it } from 'vitest';
import { resolveOwnApp } from './ownApp';

describe('resolveOwnApp', () => {
  const buttons = [{ label: 'Prices', data: 'x' }, { label: 'Open app', ownApp: true }];

  it('leaves messages without an app button alone', () => {
    const plain = [{ label: 'Prices', data: 'x' }];
    expect(resolveOwnApp(plain, 'https://example.com/app/1')).toBe(plain);
    expect(resolveOwnApp(undefined, null)).toBeUndefined();
  });

  it('swaps in the app address as a Mini App link', () => {
    expect(resolveOwnApp(buttons, 'https://example.com/app/1')).toEqual([
      { label: 'Prices', data: 'x' },
      { label: 'Open app', url: 'https://example.com/app/1', app: true },
    ]);
  });

  it('drops the button when there is no app or no https address', () => {
    expect(resolveOwnApp(buttons, null)).toEqual([{ label: 'Prices', data: 'x' }]);
    expect(resolveOwnApp(buttons, 'http://localhost:5173/app/1')).toEqual([{ label: 'Prices', data: 'x' }]);
    expect(resolveOwnApp([{ label: 'Open app', ownApp: true }], null)).toBeUndefined();
  });
});
