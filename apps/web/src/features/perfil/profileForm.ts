import { type DefaultValues, useFormContext } from 'react-hook-form';
import { z } from 'zod';

import { ageOn, todayInLima } from '../../lib/dates';
import { numberField, REQUIRED_MESSAGE } from '../../lib/numberField';
import type { Profile } from './api';
import type { GoalRate } from './texts';

const MIN_AGE = 14;
const MAX_AGE = 100;

function oneOf<const Value extends string>(values: readonly [Value, ...Value[]]) {
  return z.enum(values, { error: 'Elige una opción.' });
}

function hasValidAge(birthDate: string): boolean {
  const age = ageOn(birthDate, todayInLima());
  return age >= MIN_AGE && age <= MAX_AGE;
}

/** Fields named as in the API, so its errors land on the right input. */
export const profileSchema = z.object({
  sex: oneOf(['male', 'female']),
  birth_date: z
    .string()
    .min(1, REQUIRED_MESSAGE)
    .refine((value) => !value || hasValidAge(value), 'Debes tener entre 14 y 100 años.'),
  height_cm: numberField({ min: 100, max: 250, decimals: 1, unit: 'cm' }),
  weight_kg: numberField({ min: 25, max: 350, decimals: 2, unit: 'kg' }),
  activity_level: oneOf(['sedentary', 'light', 'moderate', 'high', 'very_high']),
  goal: oneOf(['lose', 'maintain', 'gain']),
  goal_rate_kg_week: oneOf(['0', '0.25', '0.5', '0.75']).transform(Number),
  protein_g_per_kg: numberField({ min: 1.2, max: 2.4, decimals: 1, unit: 'g por kg' }),
  fat_pct: numberField({ min: 20, max: 35, decimals: 1, unit: '%' }),
});

export type ProfileFormInput = z.input<typeof profileSchema>;
export type ProfileFormOutput = z.output<typeof profileSchema>;
export type ProfileFieldName = keyof ProfileFormInput;

export const EMPTY_PROFILE: DefaultValues<ProfileFormInput> = {
  birth_date: '',
  height_cm: '',
  weight_kg: '',
  protein_g_per_kg: '',
  fat_pct: '25',
};

export function toFormValues(profile: Profile): ProfileFormInput {
  return {
    sex: profile.sex,
    birth_date: profile.birth_date,
    height_cm: String(profile.height_cm),
    weight_kg: String(profile.weight_kg ?? ''),
    activity_level: profile.activity_level,
    goal: profile.goal,
    goal_rate_kg_week: String(profile.goal_rate_kg_week) as GoalRate,
    protein_g_per_kg: String(profile.protein_g_per_kg),
    fat_pct: String(profile.fat_pct),
  };
}

/** Props for one input of the form: its error goes away as soon as the person edits it. */
export function useProfileField(name: ProfileFieldName, onChange?: (value: string) => void) {
  const { register, clearErrors, formState } = useFormContext<ProfileFormInput>();
  const field = register(name, {
    onChange: (event: { target: { value: string } }) => {
      clearErrors(name);
      onChange?.(event.target.value);
    },
  });
  return { ...field, error: formState.errors[name]?.message };
}
