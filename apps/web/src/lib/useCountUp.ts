import { useEffect, useRef, useState } from 'react';

/** A number that eases to its new value instead of jumping, so a changing total is easy to notice. */
export function useCountUp(target: number, ms = 600): number {
  const [value, setValue] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || shown.current === target) {
      shown.current = target;
      setValue(target);
      return;
    }
    const from = shown.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / ms);
      shown.current = from + (target - from) * (1 - Math.pow(1 - progress, 3));
      setValue(shown.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);

  return value;
}
