const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 font-semibold ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export const primaryButton = `${BASE} bg-primary text-on-primary`;

// An action, not a state: ink with a thin underline and, when it helps, an icon that says
// what it does. Selected states are filled or bordered instead.
export const textButton =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg font-semibold text-ink underline ' +
  'decoration-1 underline-offset-4 hover:decoration-2 disabled:cursor-not-allowed disabled:opacity-60';

export const secondaryButton = `${BASE} border-2 border-primary text-primary hover:bg-surface`;
