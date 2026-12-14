import { type ComponentProps, useId } from 'react';

import type { Opcion } from './GrupoOpciones';
import { IconoAbajo } from './iconos';

type Props = Omit<ComponentProps<'select'>, 'id' | 'className' | 'children'> & {
  label: string;
  options: readonly Opcion[];
};

export function CampoSeleccion({ label, options, ...selectProps }: Props) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <div className="relative mt-1.5">
        <select
          {...selectProps}
          id={id}
          className="block h-12 w-full appearance-none rounded-lg border-2 border-line bg-surface pr-12 pl-4 text-ink focus:border-primary"
        >
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <IconoAbajo className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink-soft" />
      </div>
    </div>
  );
}
