import { type ComponentProps, type ReactNode, useId } from 'react';

import { MensajeError } from './MensajeError';

export type Opcion = {
  value: string;
  label: string;
};

type Props = Omit<ComponentProps<'input'>, 'type' | 'value' | 'id' | 'className'> & {
  legend: string;
  options: readonly Opcion[];
  /** Only for groups without react-hook-form, which keeps the selection by itself. */
  selected?: string;
  hint?: ReactNode;
  error?: string;
  /** Options side by side; only for a few short labels. */
  inline?: boolean;
};

/** Radio buttons with their native keyboard behavior; each row is a 44 px target. */
export function GrupoOpciones({
  legend,
  options,
  selected,
  hint,
  error,
  inline = false,
  ...inputProps
}: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <fieldset aria-describedby={describedBy || undefined}>
      <legend className="font-medium">{legend}</legend>
      {hint && (
        <p id={hintId} className="mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      <div className={`mt-2 ${inline ? 'flex flex-wrap gap-2' : 'grid gap-2'}`}>
        {options.map(({ value, label }) => (
          <label
            key={value}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border-2 bg-surface px-4 py-2 has-checked:border-primary has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${error ? 'border-danger' : 'border-line hover:border-ink-soft'} ${inline ? 'flex-1 whitespace-nowrap' : ''}`}
          >
            <input
              {...inputProps}
              type="radio"
              value={value}
              checked={selected === undefined ? undefined : value === selected}
              className="size-5 shrink-0 appearance-none rounded-full border-2 border-ink-soft checked:border-6 checked:border-primary focus-visible:outline-none"
            />
            {label}
          </label>
        ))}
      </div>
      {error && <MensajeError id={errorId}>{error}</MensajeError>}
    </fieldset>
  );
}
