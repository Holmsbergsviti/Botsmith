// Editing helpers for texts with bold, italic and the like (see richText.ts in @hob/flow)

/** `value` with `marker` put around the selection, or taken off if it is already there. Returns the new text and the selection. */
export function toggleMarker(value: string, start: number, end: number, marker: string): { value: string; start: number; end: number } {
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);
  // The markers just outside the selection, or just inside it, are taken off
  if (before.endsWith(marker) && after.startsWith(marker)) {
    return { value: before.slice(0, -marker.length) + selected + after.slice(marker.length), start: start - marker.length, end: end - marker.length };
  }
  if (selected.length >= marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(marker.length, -marker.length);
    return { value: before + inner + after, start, end: start + inner.length };
  }
  return { value: before + marker + selected + marker + after, start: start + marker.length, end: end + marker.length };
}
