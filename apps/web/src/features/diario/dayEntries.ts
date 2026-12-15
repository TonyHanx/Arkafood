import type { components } from '../../lib/api-types';
import type { Meal } from './meals';
import type { DiaryEntry } from './quantity';

export type DiaryDay = components['schemas']['DiaryDay'];
export type DiaryMeal = DiaryDay['meals'][number];
export type DayProtein = DiaryDay['protein'];

/** An entry and where it goes, to put it back exactly there if a change is undone. */
export type Placement = { meal: Meal; index: number; entry: DiaryEntry };

const MACROS = ['kcal', 'protein_g', 'carbs_g', 'fat_g'] as const;
const NUTRIENTS = [...MACROS, 'fiber_g', 'alcohol_g'] as const;
const TOP_FOODS = 5;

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

function topFoods(entries: DiaryEntry[]): DayProtein['top_foods'] {
  const foods = new Map<string, DayProtein['top_foods'][number]>();
  for (const { food_id, food_name, protein_g } of entries) {
    const previous = foods.get(food_id)?.protein_g ?? 0;
    foods.set(food_id, { food_id, name: food_name, protein_g: previous + protein_g });
  }
  return [...foods.values()]
    .filter((food) => food.protein_g > 0)
    .sort((a, b) => b.protein_g - a.protein_g || a.name.localeCompare(b.name))
    .slice(0, TOP_FOODS)
    .map((food) => ({ ...food, protein_g: roundTotal(food.protein_g) }));
}

/** The same breakdown the API makes, so it moves together with the totals. */
function proteinOf(
  { per_meal_reference_g }: DayProtein,
  meals: DiaryMeal[],
  entries: DiaryEntry[],
): DayProtein {
  const total = entries.reduce((sum, entry) => sum + entry.protein_g, 0);
  const animal = entries.reduce((sum, entry) => sum + entry.animal_protein_g, 0);
  return {
    animal_g: roundTotal(animal),
    plant_g: roundTotal(total - animal),
    animal_pct: total > 0 ? Math.round((animal * 100) / total) : 0,
    per_meal_reference_g,
    by_meal: meals
      .filter((meal) => meal.entries.length > 0)
      .map(({ meal, totals }) => ({ meal, protein_g: totals.protein_g })),
    top_foods: topFoods(entries),
  };
}

function withMeals(day: DiaryDay, meals: DiaryMeal[]): DiaryDay {
  const { targets } = day;
  const entries = meals.flatMap((meal) => meal.entries);
  const totals = sumOf(NUTRIENTS, entries);
  return {
    ...day,
    meals,
    totals,
    protein: proteinOf(day.protein, meals, entries),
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
