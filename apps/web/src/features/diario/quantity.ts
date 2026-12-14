import type { components } from '../../lib/api-types';
import { numberField } from '../../lib/numberField';
import type { FoodSummary } from '../alimentos/api';

export type DiaryEntry = components['schemas']['DiaryEntry'];
export type NutrientValues = components['schemas']['NutrientValues'];

export type AmountUnit = 'servings' | 'grams';
export type Amount = { servings: number } | { quantity_g: number };

/** What the quantity sheet needs, from a food of the catalog or from an entry already saved. */
export type Portion = {
  name: string;
  servingLabel: string;
  servingG: number;
  nutrients: NutrientValues;
  /** Grams the nutrients above are for. */
  nutrientsG: number;
};

const MAX_QUANTITY_G = 5000;
const MIN_SERVINGS = 0.01;
const SERVINGS_STEP = 0.5;
const QUANTITY_RANGE_MESSAGE = 'La cantidad debe estar entre 0.1 y 5,000 g.';

const amountFields = {
  servings: numberField({ min: MIN_SERVINGS, max: 999.99, decimals: 2, unit: 'porciones' }),
  grams: numberField({ min: 0.1, max: MAX_QUANTITY_G, decimals: 1, unit: 'g' }),
} as const;

export function foodPortion(food: FoodSummary): Portion {
  return {
    name: food.name,
    servingLabel: food.serving_label,
    servingG: food.serving_g,
    nutrients: food.per_100g,
    nutrientsG: 100,
  };
}

export function entryPortion(entry: DiaryEntry): Portion {
  return {
    name: entry.food_name,
    servingLabel: entry.serving_label,
    servingG: entry.serving_g,
    nutrients: entry,
    nutrientsG: entry.quantity_g,
  };
}

/** Same result as the API's half-up rounding: it works with whole numbers, which are exact. */
export function servingsToGrams(servings: number, servingG: number): number {
  const thousandths = Math.round(servings * 100) * Math.round(servingG * 10);
  return Math.round(thousandths / 100) / 10;
}

export function amountInGrams(amount: Amount, servingG: number): number {
  return 'servings' in amount ? servingsToGrams(amount.servings, servingG) : amount.quantity_g;
}

/** Only a preview: the API calculates the official values. */
export function nutrientsFor({ nutrients, nutrientsG }: Portion, grams: number): NutrientValues {
  const scale = (value: number) => (value * grams) / nutrientsG;
  return {
    kcal: scale(nutrients.kcal),
    protein_g: scale(nutrients.protein_g),
    carbs_g: scale(nutrients.carbs_g),
    fat_g: scale(nutrients.fat_g),
    fiber_g: scale(nutrients.fiber_g),
    alcohol_g: scale(nutrients.alcohol_g),
  };
}

type ParsedAmount = { amount: Amount; error?: undefined } | { amount?: undefined; error: string };

export function parseAmount(unit: AmountUnit, text: string, servingG: number): ParsedAmount {
  const result = amountFields[unit].safeParse(text);
  if (!result.success) {
    return { error: result.error.issues[0]?.message ?? QUANTITY_RANGE_MESSAGE };
  }
  const amount = unit === 'servings' ? { servings: result.data } : { quantity_g: result.data };
  const grams = amountInGrams(amount, servingG);
  return grams > 0 && grams <= MAX_QUANTITY_G ? { amount } : { error: QUANTITY_RANGE_MESSAGE };
}

/** The same quantity written in the other unit, so switching never starts over. */
export function convertAmount(amount: Amount, unit: AmountUnit, servingG: number): string {
  const grams = amountInGrams(amount, servingG);
  if (unit === 'grams') {
    return String(grams);
  }
  const servings = 'servings' in amount ? amount.servings : grams / servingG;
  return String(Math.max(Math.round(servings * 100) / 100, MIN_SERVINGS));
}

/** Goes to the next half serving: from 0.75, up is 1 and down is 0.5. */
export function stepServings(servings: number, direction: 1 | -1): number {
  const steps = servings / SERVINGS_STEP;
  const next = direction === 1 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
  return Math.max(next, 1) * SERVINGS_STEP;
}
