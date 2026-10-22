import { describe, expect, it } from 'vitest';
import { dragEdge, snap } from './resize';

describe('dragEdge', () => {
  // A half-width block in the right half of the page: columns 61 to 120
  it('drags the right edge to any width, keeping the left edge', () => {
    expect(dragEdge('right', 100, 1, 60, true)).toEqual({ w: 100, x: 1 });
    expect(dragEdge('right', 47, 1, 60, true)).toEqual({ w: 47, x: 1 });
  });
  it('drags the left edge to any width, keeping the right edge', () => {
    expect(dragEdge('left', 30, 61, 120, true)).toEqual({ w: 90, x: 31 });
    expect(dragEdge('left', 70, 61, 120, true)).toEqual({ w: 50, x: 71 });
  });
  it('sticks to a third, half, two thirds and full when close', () => {
    expect(dragEdge('right', 42, 1, 60, true)).toEqual({ w: 40, x: 1 });
    expect(dragEdge('right', 58, 1, 60, true)).toEqual({ w: 60, x: 1 });
    expect(dragEdge('right', 118, 1, 60, true)).toEqual({ w: undefined, x: undefined });
    expect(dragEdge('left', 1, 61, 120, true)).toEqual({ w: undefined, x: undefined });
  });
  it('never goes narrower than a tenth or past the edge of the page', () => {
    expect(dragEdge('right', 3, 1, 60, true)).toEqual({ w: 12, x: 1 });
    expect(dragEdge('left', 119, 61, 120, true)).toEqual({ w: 12, x: 109 });
    expect(dragEdge('right', 200, 61, 120, true)).toEqual({ w: 60, x: 61 });
    expect(dragEdge('left', -20, 1, 60, true)).toEqual({ w: 60, x: 1 });
  });
  it('does not pin a block that follows the one before it', () => {
    expect(dragEdge('right', 50, 1, 40, false)).toEqual({ w: 50, x: undefined });
    expect(dragEdge('left', 20, 1, 40, false)).toEqual({ w: 20, x: 21 });
  });
  it('only snaps to sizes that fit', () => {
    expect(dragEdge('right', 118, 91, 120, true)).toEqual({ w: 28, x: 91 });
  });
});

describe('snap', () => {
  it('takes the first target within the tolerance', () => {
    expect(snap(42, [40, 60], 3)).toBe(40);
    expect(snap(50, [40, 60], 3)).toBe(50);
  });
});
