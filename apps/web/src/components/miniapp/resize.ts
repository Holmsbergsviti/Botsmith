import { GRID_COLUMNS, MIN_SPAN, type SizePatch } from '@hob/flow';

// The arithmetic behind dragging a block's edges in the builder, kept apart from the pointer events so it can be tested.

/** Dragging a width or height edge sticks to these when it comes close, so the usual sizes are easy to hit */
export const SNAP_SPANS = [40, 60, 80, 120];
export const SNAP_COLUMNS = 3;
export const SNAP_PIXELS = 8;

export const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
export const snap = (value: number, targets: number[], tolerance: number) => targets.find((n) => Math.abs(n - value) <= tolerance) ?? value;

/**
 * The new width (and start column) when an edge is dragged.
 * `edge` is where the pointer's edge is on the 120-column grid (0 is the left of the page, 120 the right).
 * `startCol` and `endCol` are the first and last columns the block covers now; the edge that is not dragged stays put.
 * `placed` is whether the block has a start column of its own (otherwise it keeps following the block before it).
 */
export function dragEdge(side: 'left' | 'right', edge: number, startCol: number, endCol: number, placed: boolean): SizePatch {
  const room = side === 'right' ? GRID_COLUMNS - startCol + 1 : endCol;
  const raw = side === 'right' ? Math.round(edge) - startCol + 1 : endCol - Math.round(edge);
  const span = snap(clamp(raw, MIN_SPAN, room), SNAP_SPANS.filter((n) => n <= room), SNAP_COLUMNS);
  if (span >= GRID_COLUMNS) return { w: undefined, x: undefined };
  return { w: span, x: side === 'left' ? endCol - span + 1 : placed ? startCol : undefined };
}
