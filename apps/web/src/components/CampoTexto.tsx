import { type ComponentProps, type ReactNode, useId } from 'react';

import { MensajeError } from './MensajeError';

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  label: string;
  hint?: ReactNode;
  error?: string;
  /** Unit shown inside the input, at the end: "kg", "cm". */
  unit?: string;
  /** Control placed inside the input, at the end. */
  action?: ReactNode;
};

export function CampoTexto({ label, hint, error, unit, action, ...inputProps }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
        {unit && <span className="sr-only"> ({unit})</span>}
      </label>
      <div className="relative mt-1.5">
        <input
          {...inputProps}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`h-12 w-full rounded-lg border-2 bg-surface px-4 text-ink focus:border-primary ${error ? 'border-danger' : 'border-line'} ${unit ? 'pr-14' : ''} ${action ? 'pr-24' : ''}`}
        />
        {unit && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-ink-soft"
          >
            {unit}
          </span>
        )}
        {action && <div className="absolute inset-y-0 right-1 flex items-center">{action}</div>}
      </div>
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && <MensajeError id={errorId}>{error}</MensajeError>}
    </div>
  );
}
