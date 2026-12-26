import { type Ref, useId } from 'react';

import { GrupoOpciones } from '../../components/GrupoOpciones';
import { IconoMas, IconoMenos } from '../../components/iconos';
import { MensajeError } from '../../components/MensajeError';
import { parseNumber } from '../../lib/numberField';
import { type AmountUnit, stepServings } from './quantity';
import { GRAMS, LESS, MORE, QUANTITY, SERVINGS, SHORTCUTS } from './texts';

const UNITS = [
  { value: 'servings', label: SERVINGS },
  { value: 'grams', label: GRAMS },
] as const;

const FREQUENT_SERVINGS = [
  { servings: 0.5, text: '½', unit: 'porción' },
  { servings: 1, text: '1', unit: 'porción' },
  { servings: 1.5, text: '1½', unit: 'porciones' },
  { servings: 2, text: '2', unit: 'porciones' },
] as const;

const STEP_BUTTON =
  'grid size-12 shrink-0 place-items-center rounded-lg border-2 border-primary text-primary ' +
  'hover:bg-bg aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:text-ink-soft';

type Props = {
  unit: AmountUnit;
  text: string;
  error?: string;
  inputRef: Ref<HTMLInputElement>;
  onChangeUnit: (unit: AmountUnit) => void;
  onChangeText: (text: string) => void;
};

export function SelectorCantidad({
  unit,
  text,
  error,
  inputRef,
  onChangeUnit,
  onChangeText,
}: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  const typed = parseNumber(text);
  const servings = Number.isNaN(typed) ? 0 : typed;
  const isServings = unit === 'servings';
  const isLowest = servings <= 0.5;

  function step(direction: 1 | -1) {
    onChangeText(String(stepServings(servings, direction)));
  }

  return (
    <div>
      <GrupoOpciones
        legend={QUANTITY}
        name={`${id}-unit`}
        options={UNITS}
        inline
        selected={unit}
        onChange={(event) => onChangeUnit(event.target.value as AmountUnit)}
      />
      <div className="mt-3 flex items-center gap-2">
        {isServings && (
          <button
            type="button"
            aria-label={LESS}
            aria-disabled={isLowest}
            onClick={() => !isLowest && step(-1)}
            className={STEP_BUTTON}
          >
            <IconoMenos className="size-5" />
          </button>
        )}
        <div className="relative min-w-0 flex-1">
          <label htmlFor={id} className="sr-only">
            {isServings ? 'Número de porciones' : 'Cantidad en gramos'}
          </label>
          <input
            ref={inputRef}
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(event) => onChangeText(event.target.value)}
            onFocus={(event) => event.target.select()}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`h-12 w-full rounded-lg border-2 bg-surface px-4 text-center text-lg font-semibold text-ink focus:border-primary ${error ? 'border-danger' : 'border-line'}`}
          />
          {!isServings && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-ink-soft"
            >
              g
            </span>
          )}
        </div>
        {isServings && (
          <button type="button" aria-label={MORE} onClick={() => step(1)} className={STEP_BUTTON}>
            <IconoMas className="size-5" />
          </button>
        )}
      </div>
      {error && <MensajeError id={errorId}>{error}</MensajeError>}
      {isServings && (
        <div role="group" aria-label={SHORTCUTS} className="mt-2 grid grid-cols-4 gap-2">
          {FREQUENT_SERVINGS.map(({ servings: value, text: label, unit: noun }) => (
            <button
              key={value}
              type="button"
              aria-pressed={servings === value}
              onClick={() => onChangeText(String(value))}
              className="min-h-11 rounded-lg border-2 border-line font-medium hover:border-ink-soft aria-pressed:border-primary aria-pressed:font-bold"
            >
              {label} <span className="sr-only">{noun}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
