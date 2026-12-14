const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 font-semibold ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

export const primaryButton = `${BASE} bg-primary text-on-primary`;

export const textButton =
  'inline-flex min-h-11 items-center gap-1 rounded-lg font-semibold text-primary underline ' +
  'decoration-2 underline-offset-4 hover:no-underline disabled:cursor-not-allowed disabled:opacity-60';

export const secondaryButton = `${BASE} border-2 border-primary text-primary hover:bg-surface`;
