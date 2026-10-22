import { describe, expect, it } from 'vitest';
import { toggleMarker } from './richEdit';

describe('toggleMarker', () => {
  it('puts the marker around the selected words and keeps them selected', () => {
    expect(toggleMarker('Hello big world', 6, 9, '**')).toEqual({ value: 'Hello **big** world', start: 8, end: 11 });
  });

  it('takes the marker off when it is just outside the selection', () => {
    expect(toggleMarker('Hello **big** world', 8, 11, '**')).toEqual({ value: 'Hello big world', start: 6, end: 9 });
  });

  it('takes the marker off when the selection includes it', () => {
    expect(toggleMarker('Hello **big** world', 6, 13, '**')).toEqual({ value: 'Hello big world', start: 6, end: 9 });
  });

  it('works at the very start and end', () => {
    expect(toggleMarker('word', 0, 4, '__')).toEqual({ value: '__word__', start: 2, end: 6 });
  });

  it('adds a different marker next to one already there', () => {
    expect(toggleMarker('**big**', 2, 5, '__')).toEqual({ value: '**__big__**', start: 4, end: 7 });
  });
});
