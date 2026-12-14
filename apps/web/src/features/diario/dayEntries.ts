import type { components } from '../../lib/api-types';
import type { Meal } from './meals';
import type { DiaryEntry } from './quantity';

export type DiaryDay = components['schemas']['DiaryDay'];
export type DiaryMeal = DiaryDay['meals'][number];

/** An entry and where it goes, to put it back exactly there if a change is undone. */
export type Placement = { meal: Meal; index: number; entry: DiaryEntry };

const MACROS = ['kcal', 'protein_g', 'carbs_g', 'fat_g'] as const;
const NUTRIENTS = [...MACROS, 'fiber_g', 'alcohol_g'] as const;

function roundTotal(value: number): number {
  return Math.round(value * 10) / 10;
}

function sumOf<Name extends (typeof NUTRIENTS)[number]>(
  names: readonly Name[],
  entries: DiaryEntry[],
): Record<Name, number> {
  const totals = names.map((name) => [
    name,
    roundTotal(entries.reduce((total, entry) => total + entry[name], 0)),
  ]);
  return Object.fromEntries(totals) as Record<Name, number>;
}

/** Protein details are left for the API: no screen shows them before it answers. */
function withMeals(day: DiaryDay, meals: DiaryMeal[]): DiaryDay {
  const { targets } = day;
  const totals = sumOf(
    NUTRIENTS,
    meals.flatMap((meal) => meal.entries),
  );
  return {
    ...day,
    meals,
    totals,
    remaining: targets && {
      kcal: roundTotal(targets.kcal - totals.kcal),
      protein_g: roundTotal(targets.protein_g - totals.protein_g),
      carbs_g: roundTotal(targets.carbs_g - totals.carbs_g),
      fat_g: roundTotal(targets.fat_g - totals.fat_g),
    },
  };
}

function withMealEntries(meal: DiaryMeal, entries: DiaryEntry[]): DiaryMeal {
  return { ...meal, entries, totals: sumOf(MACROS, entries) };
}

export function withoutEntry(day: DiaryDay, entryId: string): DiaryDay {
  return withMeals(
    day,
    day.meals.map((meal) =>
      withMealEntries(
        meal,
        meal.entries.filter(({ id }) => id !== entryId),
      ),
    ),
  );
}

/** Places the entry, taking it first from wherever it was, so repeating it changes nothing. */
export function withEntry(day: DiaryDay, { meal, index, entry }: Placement): DiaryDay {
  const others = withoutEntry(day, entry.id);
  return withMeals(
    others,
    others.meals.map((item) =>
      item.meal === meal ? withMealEntries(item, item.entries.toSpliced(index, 0, entry)) : item,
    ),
  );
}
