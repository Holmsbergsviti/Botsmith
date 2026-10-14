import { useCallback, useRef, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T | null;
  future: T[];
}

export interface UpdateOptions {
  /**
   * Consecutive updates with the same key become one undo step, e.g. typing
   * into one block's text, or one drag of a block across the canvas.
   */
  coalesce?: string;
}

const LIMIT = 100;

/** Editor state with undo/redo. `present` is null until `reset` loads the first value. */
export function useHistory<T>() {
  const [state, setState] = useState<HistoryState<T>>({ past: [], present: null, future: [] });
  const lastKey = useRef<string | null>(null);

  const update = useCallback((fn: (prev: T) => T, options: UpdateOptions = {}) => {
    // Decide outside the state updater: React may run updaters twice in dev
    const merge = !!options.coalesce && options.coalesce === lastKey.current;
    lastKey.current = options.coalesce ?? null;
    setState((s) => {
      if (s.present === null) return s;
      const next = fn(s.present);
      if (next === s.present) return s;
      if (merge) return { ...s, present: next, future: [] };
      return { past: [...s.past, s.present].slice(-LIMIT), present: next, future: [] };
    });
  }, []);

  const reset = useCallback((value: T) => {
    lastKey.current = null;
    setState({ past: [], present: value, future: [] });
  }, []);

  const undo = useCallback(() => {
    lastKey.current = null;
    setState((s) =>
      s.past.length && s.present !== null
        ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1]!, future: [s.present, ...s.future] }
        : s,
    );
  }, []);

  const redo = useCallback(() => {
    lastKey.current = null;
    setState((s) =>
      s.future.length && s.present !== null
        ? { past: [...s.past, s.present], present: s.future[0]!, future: s.future.slice(1) }
        : s,
    );
  }, []);

  return {
    present: state.present,
    update,
    reset,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

/** True when a key press is meant for a text field rather than the editor. */
export function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}
