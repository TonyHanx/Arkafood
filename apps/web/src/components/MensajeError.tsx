import type { ReactNode } from 'react';

import { IconoAlerta } from './iconos';

type Props = {
  id?: string;
  children: ReactNode;
};

/** The icon and the bold text mark the error, so it never depends on color. */
export function MensajeError({ id, children }: Props) {
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-sm font-semibold text-ink">
      <IconoAlerta className="mt-0.5 size-4.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
