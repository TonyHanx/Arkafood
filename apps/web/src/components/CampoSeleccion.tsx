import { type ComponentProps, useId } from 'react';

import type { Opcion } from './GrupoOpciones';
import { IconoAbajo } from './iconos';
import { MensajeError } from './MensajeError';

type Props = Omit<ComponentProps<'select'>, 'id' | 'className' | 'children'> & {
  label: string;
  options: readonly Opcion[];
  error?: string;
};

export function CampoSeleccion({ label, options, error, ...selectProps }: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="relative mt-1.5">
        <select
          {...selectProps}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`block h-12 w-full appearance-none rounded-lg border-2 bg-surface pr-12 pl-4 text-ink focus:border-primary ${error ? 'border-danger' : 'border-line'}`}
        >
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <IconoAbajo className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink-soft" />
      </div>
      {error && <MensajeError id={errorId}>{error}</MensajeError>}
    </div>
  );
}
