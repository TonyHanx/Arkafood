import { type FormEvent, useRef, useState } from 'react';

import { primaryButton, textButton } from '../../components/buttonStyles';
import { CampoTexto } from '../../components/CampoTexto';
import { Hoja } from '../../components/Hoja';
import { numberField } from '../../lib/numberField';
import { DAILY_WEIGHT, DELETE_WEIGHT, LOG_WEIGHT, SAVE_CHANGES } from './texts';

const weightField = numberField({ min: 25, max: 350, decimals: 2, unit: 'kg' });

type Props = {
  title: string;
  /** The weight already saved that day; without it, this is a new one. */
  weightKg?: number;
  hint?: string;
  onSave: (weightKg: number) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function HojaPeso({ title, weightKg, hint, onSave, onDelete, onClose }: Props) {
  const [text, setText] = useState(weightKg === undefined ? '' : String(weightKg));
  const [error, setError] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);
  const isNew = weightKg === undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = weightField.safeParse(text);
    if (!result.success) {
      setError(result.error.issues[0]?.message);
      formRef.current?.querySelector('input')?.focus();
    } else if (result.data === weightKg) {
      onClose();
    } else {
      onSave(result.data);
    }
  }

  return (
    <Hoja title={title} onClose={onClose}>
      <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-3">
        <CampoTexto
          label={DAILY_WEIGHT}
          hint={hint}
          unit="kg"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          error={error}
          onChange={(event) => {
            setText(event.target.value);
            setError(undefined);
          }}
        />
        <button type="submit" className={`${primaryButton} mt-5 min-h-12 w-full`}>
          {isNew ? LOG_WEIGHT : SAVE_CHANGES}
        </button>
        {!isNew && (
          <div className="mt-2 flex justify-center">
            <button type="button" onClick={onDelete} className={textButton}>
              {DELETE_WEIGHT}
            </button>
          </div>
        )}
      </form>
    </Hoja>
  );
}
