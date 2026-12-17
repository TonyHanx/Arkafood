import { type FieldValues, type Path, type UseFormReturn, useFormContext } from 'react-hook-form';
import { z } from 'zod';

import { ApiError } from '../../lib/api';
import { numberField, parseNumber, REQUIRED_MESSAGE } from '../../lib/numberField';
import type { NutrientValues } from '../diario/quantity';
import type { FoodDetail, FoodInput } from './api';

export const MAX_EXTRA_SERVINGS = 8;
const MAX_LABEL_VALUE = 9999;
const KCAL_PER_G = { protein: 4, carbs: 4, fiber: 2, fat: 9, alcohol: 7 } as const;
const HIGH_PROTEIN_MIN_KCAL_SHARE = 0.2;
const HIGH_PROTEIN_MIN_SERVING_G = 5;

export const PROTEIN_SOURCES = ['animal', 'vegetal', 'mixta'] as const;
export type ProteinSource = (typeof PROTEIN_SOURCES)[number];
export type NutrientsPer = FoodInput['nutrients_per'];

/** The API key for the sum of the macros, which belongs to no single field. */
export const MACROS_ERROR = 'root.macros';
const KCAL_MISMATCH_KEY = 'confirm_kcal_mismatch';

function text(max: number) {
  return z.string().trim().min(1, REQUIRED_MESSAGE).max(max, `Usa como máximo ${max} caracteres.`);
}

const grams = numberField({ min: 0.1, max: 5000, decimals: 1, unit: 'g' });
const labelGrams = numberField({ min: 0, max: MAX_LABEL_VALUE, decimals: 2, unit: 'g' });
const animalPercent = numberField({ min: 1, max: 99, decimals: 0, unit: '%' });
/** Fiber and alcohol are often missing from a label: empty means zero. */
const optionalGrams = z
  .string()
  .transform((value) => value.trim() || '0')
  .pipe(labelGrams);

export const foodSchema = z
  .object({
    name: text(80),
    category_id: z.string().min(1, 'Elige una categoría.'),
    serving_label: text(40),
    serving_g: grams,
    nutrients_per: z.enum(['serving', '100g']),
    kcal: numberField({ min: 0, max: MAX_LABEL_VALUE, decimals: 1, unit: 'kcal' }),
    protein_g: labelGrams,
    carbs_g: labelGrams,
    fat_g: labelGrams,
    fiber_g: optionalGrams,
    alcohol_g: optionalGrams,
    protein_source: z.enum(PROTEIN_SOURCES).nullable(),
    animal_pct: z.string(),
    extra_servings: z.array(z.object({ label: text(40), grams })).max(MAX_EXTRA_SERVINGS),
  })
  .transform((values, context) => {
    const { protein_source: source, animal_pct: percentText, ...rest } = values;
    let animalProteinPct = source === 'animal' ? 100 : 0;
    if (values.protein_g > 0 && !source) {
      context.addIssue({
        code: 'custom',
        path: ['protein_source'],
        message: 'Elige de dónde viene la proteína.',
      });
    }
    if (source === 'mixta') {
      const percent = animalPercent.safeParse(percentText);
      if (percent.success) {
        animalProteinPct = percent.data;
      } else {
        context.addIssue({
          code: 'custom',
          path: ['animal_pct'],
          message: percent.error.issues[0]?.message ?? REQUIRED_MESSAGE,
        });
      }
    }
    return { ...rest, animal_protein_pct: animalProteinPct };
  });

export type FoodFormInput = z.input<typeof foodSchema>;
export type FoodFormOutput = z.output<typeof foodSchema>;

export function newFoodValues(name = ''): FoodFormInput {
  return {
    name,
    category_id: '',
    serving_label: '',
    serving_g: '',
    nutrients_per: 'serving',
    kcal: '',
    protein_g: '',
    carbs_g: '',
    fat_g: '',
    fiber_g: '',
    alcohol_g: '',
    protein_source: null,
    animal_pct: '',
    extra_servings: [],
  };
}

function proteinSourceOf({ animal_protein_pct: percent }: FoodDetail): ProteinSource {
  if (percent === 100) {
    return 'animal';
  }
  return percent === 0 ? 'vegetal' : 'mixta';
}

/** A saved food comes back per 100 g, which is how it is kept: no rounding on the way. */
export function editFoodValues(food: FoodDetail): FoodFormInput {
  const { per_100g: values } = food;
  const source = proteinSourceOf(food);
  return {
    name: food.name,
    category_id: food.category_id,
    serving_label: food.serving_label,
    serving_g: String(food.serving_g),
    nutrients_per: '100g',
    kcal: String(values.kcal),
    protein_g: String(values.protein_g),
    carbs_g: String(values.carbs_g),
    fat_g: String(values.fat_g),
    fiber_g: values.fiber_g ? String(values.fiber_g) : '',
    alcohol_g: values.alcohol_g ? String(values.alcohol_g) : '',
    protein_source: source,
    animal_pct: source === 'mixta' ? String(food.animal_protein_pct) : '',
    extra_servings: food.extra_servings.map(({ label, grams: servingG }) => ({
      label,
      grams: String(servingG),
    })),
  };
}

export function toFoodInput(values: FoodFormOutput, confirmKcalMismatch: boolean): FoodInput {
  return { ...values, confirm_kcal_mismatch: confirmKcalMismatch };
}

export type LabelPreview = {
  servingLabel: string;
  servingG: number;
  perServing: NutrientValues;
  per100g: NutrientValues;
};

type LabelValues = Pick<
  FoodFormInput,
  | 'serving_label'
  | 'serving_g'
  | 'nutrients_per'
  | 'kcal'
  | 'protein_g'
  | 'carbs_g'
  | 'fat_g'
  | 'fiber_g'
  | 'alcohol_g'
>;

function optionalNumber(value: string | undefined): number {
  return value?.trim() ? parseNumber(value) : 0;
}

/** What the food will look like, while the label is still being typed. Only a preview. */
export function labelPreview(values: Partial<LabelValues>): LabelPreview | undefined {
  const servingG = parseNumber(values.serving_g ?? '');
  const label: NutrientValues = {
    kcal: parseNumber(values.kcal ?? ''),
    protein_g: parseNumber(values.protein_g ?? ''),
    carbs_g: parseNumber(values.carbs_g ?? ''),
    fat_g: parseNumber(values.fat_g ?? ''),
    fiber_g: optionalNumber(values.fiber_g),
    alcohol_g: optionalNumber(values.alcohol_g),
  };
  if (!(servingG > 0) || Object.values(label).some(Number.isNaN)) {
    return undefined;
  }
  const labelGramsFor = values.nutrients_per === '100g' ? 100 : servingG;
  const scale = (grams: number): NutrientValues =>
    Object.fromEntries(
      Object.entries(label).map(([name, value]) => [name, (value * grams) / labelGramsFor]),
    ) as NutrientValues;
  return {
    servingLabel: values.serving_label?.trim() ?? '',
    servingG,
    perServing: scale(servingG),
    per100g: scale(100),
  };
}

/** Same factors as the API: the fiber, already inside the carbs, gives 2 kcal per gram. */
export function expectedKcal(values: NutrientValues): number {
  return (
    KCAL_PER_G.protein * values.protein_g +
    KCAL_PER_G.carbs * Math.max(values.carbs_g - values.fiber_g, 0) +
    KCAL_PER_G.fiber * values.fiber_g +
    KCAL_PER_G.fat * values.fat_g +
    KCAL_PER_G.alcohol * values.alcohol_g
  );
}

/** The rule of the dataset, which the API applies when it saves. */
export function looksHighProtein({ per100g, servingG }: LabelPreview): boolean {
  const proteinKcal = KCAL_PER_G.protein * per100g.protein_g;
  return (
    per100g.kcal > 0 &&
    proteinKcal > HIGH_PROTEIN_MIN_KCAL_SHARE * per100g.kcal &&
    (per100g.protein_g * servingG) / 100 >= HIGH_PROTEIN_MIN_SERVING_G
  );
}

/**
 * Puts each API problem next to its field. The kcal that do not match the macros are not an
 * error but a question, so they go to `onKcalMismatch`.
 */
export function showFoodErrors<Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
  error: Error,
  onKcalMismatch: (message: string) => void,
): void {
  const details = error instanceof ApiError ? (error.details ?? {}) : {};
  const fieldErrors = Object.entries(details).filter(([key]) => key !== KCAL_MISMATCH_KEY);
  const mismatch = details[KCAL_MISMATCH_KEY];
  if (mismatch !== undefined) {
    onKcalMismatch(typeof mismatch === 'string' ? mismatch : error.message);
  }
  if (fieldErrors.length === 0 && mismatch === undefined) {
    form.setError('root', { message: error.message });
    return;
  }
  fieldErrors.forEach(([key, message], index) => {
    const path = key === 'macros' ? MACROS_ERROR : key;
    form.setError(path as Path<Input>, { message: String(message) }, { shouldFocus: index === 0 });
  });
}

export type FoodFieldName = Path<FoodFormInput>;

/** Props for one input of the form: its error goes away as soon as the person edits it. */
export function useFoodField(name: FoodFieldName, onChange?: (value: string) => void) {
  const { register, clearErrors, getFieldState, formState } = useFormContext<FoodFormInput>();
  const field = register(name, {
    onChange: (event: { target: { value: string } }) => {
      clearErrors(name);
      onChange?.(event.target.value);
    },
  });
  return { ...field, error: getFieldState(name, formState).error?.message };
}
