import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import { ApiError } from './api';

/** Puts each API error next to its field, or above the form when it is about no field. */
export function showApiError<Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
  error: Error,
) {
  const details = error instanceof ApiError ? (error.details ?? {}) : {};
  const fields = Object.keys(form.getValues()).filter((name) => name in details);
  if (fields.length === 0) {
    form.setError('root', { message: error.message });
    return;
  }
  fields.forEach((name, index) => {
    form.setError(
      name as Path<Input>,
      { message: String(details[name]) },
      { shouldFocus: index === 0 },
    );
  });
}
