import { type FormEvent, type ReactNode, useRef, useState } from 'react';

import { primaryButton } from '../../components/buttonStyles';
import { CampoTexto } from '../../components/CampoTexto';
import { MensajeError } from '../../components/MensajeError';
import { ApiError } from '../../lib/api';
import { textField } from '../../lib/textField';
import { MEAL_NAME, SAVING } from './texts';

const mealName = textField(60);

type Props = {
  initialName: string;
  submitLabel: string;
  /** Saves the name; when it fails, the error goes next to the field or below it. */
  onSubmit: (name: string) => Promise<unknown>;
  /** Below the button. */
  children?: ReactNode;
};

export function FormularioNombreComida({ initialName, submitLabel, onSubmit, children }: Props) {
  const [name, setName] = useState(initialName);
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function showFieldError(message: string) {
    setFieldError(message);
    formRef.current?.querySelector('input')?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = mealName.safeParse(name);
    if (!result.success) {
      showFieldError(result.error.issues[0]?.message ?? '');
      return;
    }
    setIsPending(true);
    setFormError(undefined);
    try {
      await onSubmit(result.data);
    } catch (error) {
      setIsPending(false);
      const detail = error instanceof ApiError ? error.details?.name : undefined;
      if (typeof detail === 'string') {
        showFieldError(detail);
      } else {
        setFormError(error instanceof Error ? error.message : String(error));
      }
    }
  }

  return (
    <form ref={formRef} noValidate onSubmit={(event) => void handleSubmit(event)} className="mt-4">
      <CampoTexto
        label={MEAL_NAME}
        autoComplete="off"
        value={name}
        error={fieldError}
        onChange={(event) => {
          setName(event.target.value);
          setFieldError(undefined);
        }}
      />
      {formError && (
        <div role="alert">
          <MensajeError>{formError}</MensajeError>
        </div>
      )}
      <button
        type="submit"
        disabled={isPending}
        className={`${primaryButton} mt-5 min-h-12 w-full`}
      >
        {isPending ? SAVING : submitLabel}
      </button>
      {children}
    </form>
  );
}
