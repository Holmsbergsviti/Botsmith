import { useEffect, useRef } from 'react';

/** How long the builder waits after the last change before it saves the draft by itself */
export const AUTOSAVE_DELAY_MS = 3000;

/**
 * Saves a little after the last change. `schedule` restarts the wait, so a burst of edits is one save. When a save
 * fails (the toast already says so) it is not retried until the next change, so a broken connection does not turn
 * into a save and an error every few seconds.
 */
export function createAutosaver(save: () => Promise<boolean>, delay = AUTOSAVE_DELAY_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failed: unknown;
  return {
    schedule(change: unknown) {
      clearTimeout(timer);
      if (change === failed) return;
      timer = setTimeout(() => {
        void save().then((ok) => {
          if (!ok) failed = change;
        });
      }, delay);
    },
    cancel() {
      clearTimeout(timer);
    },
  };
}

/**
 * Keeps a builder's draft saved without anyone pressing Save. `change` is whatever stands for the current content
 * (the app or the blocks, which are replaced on every edit); `enabled` is false while there is nothing to save, a
 * save or publish is running, or the content is not valid yet.
 */
export function useAutosave(change: unknown, enabled: boolean, save: () => Promise<boolean>) {
  const latest = useRef(save);
  latest.current = save;
  const saver = useRef<ReturnType<typeof createAutosaver>>();
  saver.current ??= createAutosaver(() => latest.current());

  useEffect(() => {
    if (!enabled) return;
    saver.current!.schedule(change);
    return () => saver.current!.cancel();
  }, [change, enabled]);
}
