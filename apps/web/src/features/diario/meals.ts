import type { components } from '../../lib/api-types';
import { timeInLima } from '../../lib/dates';

export type Meal = components['schemas']['DiaryMeal']['meal'];

type MealInfo = {
  meal: Meal;
  name: string;
  /** "el desayuno", "la cena". */
  article: 'el' | 'la';
  /** Value of "comida" in the URL. */
  slug: string;
  /** Suggested until this time in Lima, not included (spec 4.6). */
  until: string;
};

export const MEALS: readonly MealInfo[] = [
  { meal: 'breakfast', name: 'Desayuno', article: 'el', slug: 'desayuno', until: '10:30' },
  {
    meal: 'mid_morning',
    name: 'Media mañana',
    article: 'la',
    slug: 'media-manana',
    until: '12:30',
  },
  { meal: 'lunch', name: 'Almuerzo', article: 'el', slug: 'almuerzo', until: '16:00' },
  { meal: 'afternoon_snack', name: 'Lonche', article: 'el', slug: 'lonche', until: '19:00' },
  { meal: 'dinner', name: 'Cena', article: 'la', slug: 'cena', until: '24:00' },
];

function mealInfo(meal: Meal): MealInfo {
  const info = MEALS.find((item) => item.meal === meal);
  if (!info) {
    throw new Error(`Unknown meal: ${meal}`);
  }
  return info;
}

export function mealName(meal: Meal): string {
  return mealInfo(meal).name;
}

/** "el desayuno", "la media mañana". */
export function mealWithArticle(meal: Meal): string {
  const { article, name } = mealInfo(meal);
  return `${article} ${name.toLowerCase()}`;
}

export function isFeminineMeal(meal: Meal): boolean {
  return mealInfo(meal).article === 'la';
}

export function mealSlug(meal: Meal): string {
  return mealInfo(meal).slug;
}

export function mealFromSlug(slug: string | null): Meal | undefined {
  return MEALS.find((item) => item.slug === slug)?.meal;
}

/** Breakfast, lunch and dinner: the ones the protein guide is for. */
export function isMainMeal(meal: Meal): boolean {
  return meal === 'breakfast' || meal === 'lunch' || meal === 'dinner';
}

export function suggestedMeal(now: Date = new Date()): Meal {
  const time = timeInLima(now);
  return MEALS.find(({ until }) => time < until)?.meal ?? 'dinner';
}
