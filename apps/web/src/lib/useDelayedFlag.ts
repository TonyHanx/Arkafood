import { useEffect, useState } from 'react';

/**
 * True once `active` has stayed true for `delayMs`. Skeletons use it so quick loads
 * never flash a placeholder (spec 8.3: only when the wait passes 300 ms).
 */
export function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => {
      clearTimeout(timer);
      setElapsed(false);
    };
  }, [active, delayMs]);

  return active && elapsed;
}
