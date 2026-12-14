import { useSyncExternalStore } from 'react';

import { todayInLima } from './dates';

const CHECK_EVERY_MS = 30_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, CHECK_EVERY_MS);
  // Phones pause timers in the background, so coming back to the app checks again.
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Today in Lima, updated if midnight passes while the app is open. */
export function useToday(): string {
  return useSyncExternalStore(subscribe, () => todayInLima());
}
