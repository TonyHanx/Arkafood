import type { ReactNode } from 'react';

import { IconoAlerta } from './iconos';

type Props = {
  id?: string;
  children: ReactNode;
};

/** Red, with an icon and bold text, so the error never depends on color alone. */
export function MensajeError({ id, children }: Props) {
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-sm font-semibold text-danger">
      <IconoAlerta className="mt-0.5 size-4.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
