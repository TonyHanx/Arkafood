import { useId } from 'react';
import { useFieldArray } from 'react-hook-form';

import { textButton } from '../../components/buttonStyles';
import { CampoTexto } from '../../components/CampoTexto';
import { IconoCerrar, IconoMas } from '../../components/iconos';
import { type FoodFormInput, MAX_EXTRA_SERVINGS, useFoodField } from './foodForm';
import {
  ADD_SERVING,
  EXTRA_SERVINGS_HINT,
  EXTRA_SERVINGS_TITLE,
  extraServingTitle,
  removeServing,
  SERVING_GRAMS,
  SERVING_LABEL,
} from './texts';

export function CamposPorciones() {
  const titleId = useId();
  const hintId = useId();
  const { fields, append, remove } = useFieldArray<FoodFormInput>({ name: 'extra_servings' });

  return (
    <section aria-labelledby={titleId} aria-describedby={hintId}>
      <h2 id={titleId} className="headline text-xl">
        {EXTRA_SERVINGS_TITLE}
      </h2>
      <p id={hintId} className="mt-1 text-ink-soft">
        {EXTRA_SERVINGS_HINT}
      </p>
      {fields.length > 0 && (
        <ul className="mt-4 grid gap-5">
          {fields.map((field, index) => (
            <FilaPorcion key={field.id} index={index} onRemove={() => remove(index)} />
          ))}
        </ul>
      )}
      {fields.length < MAX_EXTRA_SERVINGS && (
        <button
          type="button"
          className={`${textButton} mt-3`}
          onClick={() => append({ label: '', grams: '' })}
        >
          <IconoMas className="size-5" />
          {ADD_SERVING}
        </button>
      )}
    </section>
  );
}

type FilaProps = {
  index: number;
  onRemove: () => void;
};

function FilaPorcion({ index, onRemove }: FilaProps) {
  const position = index + 1;
  const label = useFoodField(`extra_servings.${index}.label`);
  const grams = useFoodField(`extra_servings.${index}.grams`);

  return (
    <li>
      <fieldset>
        <legend className="text-sm font-semibold text-ink-soft">
          {extraServingTitle(position)}
        </legend>
        <div className="mt-1 grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-start gap-2">
          <CampoTexto label={SERVING_LABEL} autoComplete="off" maxLength={40} {...label} />
          <CampoTexto label={SERVING_GRAMS} inputMode="decimal" autoComplete="off" {...grams} />
          <button
            type="button"
            onClick={onRemove}
            aria-label={removeServing(position)}
            className="mt-7.5 grid size-12 place-items-center rounded-lg text-ink-soft hover:text-ink"
          >
            <IconoCerrar className="size-5" />
          </button>
        </div>
      </fieldset>
    </li>
  );
}
