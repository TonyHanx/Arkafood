import { useEffect, useRef, useState } from 'react';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/**
 * Counts from the number on screen to `value` every time it changes. It starts at `initial`,
 * and jumps straight to the end for people who prefer reduced motion.
 */
export function useCountUp(value: number, initial: number, durationMs: number): number {
  const [shown, setShown] = useState(initial);
  const shownRef = useRef(initial);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value) {
      return;
    }
    const duration = prefersReducedMotion() ? 0 : durationMs;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const progress = duration === 0 ? 1 : Math.min((now - start) / duration, 1);
      shownRef.current = progress === 1 ? value : from + (value - from) * easeOut(progress);
      setShown(shownRef.current);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  return shown;
}
