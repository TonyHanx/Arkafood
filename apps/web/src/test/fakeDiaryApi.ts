import type { FoodDetail } from '../features/alimentos/api';
import type { DiaryDay, Placement } from '../features/diario/dayEntries';
import type { Meal } from '../features/diario/meals';
import type { DiaryEntry } from '../features/diario/quantity';
import { CASE_A_TARGETS } from './fakeAccountApi';
import { CERVEZA, HUEVO_FRITO, LOMO_SALTADO, MI_WHEY, PAN_FRANCES, PECHUGA } from './fakeFoodsApi';
import type { FetchHandler } from './mockFetch';
import { errorResponse, jsonResponse } from './responses';

const FOODS = [PAN_FRANCES, HUEVO_FRITO, LOMO_SALTADO, PECHUGA, CERVEZA, MI_WHEY];
const MEAL_ORDER: Meal[] = ['breakfast', 'mid_morning', 'lunch', 'afternoon_snack', 'dinner'];

type Nutrient = 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g' | 'alcohol_g';
type Amount = { servings?: number; quantity_g?: number };
type Serving = { label: string; grams: number };
type MealEntry = Omit<Placement, 'index'>;
type SavedEntry = MealEntry & { date: string; deleted: boolean };

function round(value: number, places: number): number {
  return Number(value.toFixed(places));
}

function entryOf(
  food: FoodDetail,
  id: string,
  { servings, quantity_g }: Amount,
  serving: Serving = { label: food.serving_label, grams: food.serving_g },
): DiaryEntry {
  const grams = quantity_g ?? round((servings ?? 0) * serving.grams, 1);
  const scaled = (name: Nutrient) => round((food.per_100g[name] * grams) / 100, 2);
  return {
    id,
    food_id: food.id,
    food_name: food.name,
    quantity_g: grams,
    servings: servings ?? null,
    serving_label: serving.label,
    serving_g: serving.grams,
    kcal: scaled('kcal'),
    protein_g: scaled('protein_g'),
    carbs_g: scaled('carbs_g'),
    fat_g: scaled('fat_g'),
    fiber_g: scaled('fiber_g'),
    alcohol_g: scaled('alcohol_g'),
    animal_protein_g: round((food.per_100g.protein_g * grams * food.animal_protein_pct) / 1e4, 2),
  };
}

export const PAN_ENTRY = entryOf(PAN_FRANCES, 'entry-pan', { servings: 2 });
export const HUEVO_ENTRY = entryOf(HUEVO_FRITO, 'entry-huevo', { servings: 1 });
export const LOMO_ENTRY = entryOf(LOMO_SALTADO, 'entry-lomo', { servings: 1 });

/** The day of the spec example (section 7). */
export const SPEC_DAY: MealEntry[] = [
  { meal: 'breakfast', entry: PAN_ENTRY },
  { meal: 'breakfast', entry: HUEVO_ENTRY },
  { meal: 'lunch', entry: LOMO_ENTRY },
];

function sum(entries: DiaryEntry[], name: Nutrient): number {
  return round(
    entries.reduce((total, entry) => total + entry[name], 0),
    1,
  );
}

function macrosOf(entries: DiaryEntry[]) {
  return {
    kcal: sum(entries, 'kcal'),
    protein_g: sum(entries, 'protein_g'),
    carbs_g: sum(entries, 'carbs_g'),
    fat_g: sum(entries, 'fat_g'),
  };
}

function proteinOf(active: MealEntry[]): DiaryDay['protein'] {
  const entries = active.map(({ entry }) => entry);
  const total = sum(entries, 'protein_g');
  const animal = entries.reduce((grams, entry) => grams + entry.animal_protein_g, 0);
  const foodIds = [...new Set(entries.map(({ food_id }) => food_id))];
  return {
    animal_g: round(animal, 1),
    plant_g: round(total - animal, 1),
    animal_pct: total && round((animal / total) * 100, 0),
    per_meal_reference_g: 30,
    by_meal: MEAL_ORDER.flatMap((meal) => {
      const eaten = active.filter((item) => item.meal === meal).map(({ entry }) => entry);
      return eaten.length > 0 ? [{ meal, protein_g: sum(eaten, 'protein_g') }] : [];
    }),
    top_foods: foodIds
      .map((food_id) => {
        const eaten = entries.filter((entry) => entry.food_id === food_id);
        return { food_id, name: eaten[0]?.food_name ?? '', protein_g: sum(eaten, 'protein_g') };
      })
      .filter(({ protein_g }) => protein_g > 0)
      .sort((a, b) => b.protein_g - a.protein_g)
      .slice(0, 5),
  };
}

function dayOf(date: string, saved: SavedEntry[]): DiaryDay {
  const active = saved.filter((item) => item.date === date && !item.deleted);
  const entries = active.map(({ entry }) => entry);
  const totals = macrosOf(entries);
  const { kcal, protein_g, carbs_g, fat_g, fiber_g } = CASE_A_TARGETS;
  return {
    date,
    targets: { kcal, protein_g, carbs_g, fat_g, fiber_g },
    totals: { ...totals, fiber_g: sum(entries, 'fiber_g'), alcohol_g: sum(entries, 'alcohol_g') },
    remaining: {
      kcal: round(kcal - totals.kcal, 1),
      protein_g: round(protein_g - totals.protein_g, 1),
      carbs_g: round(carbs_g - totals.carbs_g, 1),
      fat_g: round(fat_g - totals.fat_g, 1),
    },
    protein: proteinOf(active),
    meals: MEAL_ORDER.map((meal) => {
      const mealEntries = active.filter((item) => item.meal === meal).map(({ entry }) => entry);
      return { meal, totals: macrosOf(mealEntries), entries: mealEntries };
    }),
  };
}

export function emptyDay(date: string): DiaryDay {
  return dayOf(date, []);
}

const DIARY_PATH = /^\/api\/v1\/diary\/([^/]+)(?:\/([^/]+))?(?:\/(restore))?$/;

/** Answers like the diary endpoints and remembers the entries. `initial` is what `date` has. */
export function createDiaryApi(date: string, initial: MealEntry[] = []): FetchHandler {
  const saved: SavedEntry[] = initial.map((item) => ({ ...item, date, deleted: false }));

  function create(
    data: Amount & { date: string; meal: Meal; food_id: string; serving_id?: string },
  ): Response {
    const food = FOODS.find(({ id }) => id === data.food_id);
    if (!food) {
      return errorResponse(404, 'not_found', 'No encontramos ese alimento.');
    }
    const serving = food.extra_servings.find(({ id }) => id === data.serving_id);
    const entry = entryOf(food, `entry-${saved.length + 1}`, data, serving);
    saved.push({ date: data.date, meal: data.meal, deleted: false, entry });
    return jsonResponse({ ...entry, date: data.date, meal: data.meal }, 201);
  }

  function update(item: SavedEntry, { meal, ...amount }: Amount & { meal?: Meal }) {
    item.meal = meal ?? item.meal;
    const food = FOODS.find(({ id }) => id === item.entry.food_id);
    if (food && Object.keys(amount).length > 0) {
      const { serving_label: label, serving_g: grams } = item.entry;
      item.entry = entryOf(food, item.entry.id, amount, { label, grams });
    }
  }

  return (url, { method, body }) => {
    const match = DIARY_PATH.exec(url.pathname);
    if (!match) {
      return undefined;
    }
    const [, resource = '', entryId, action] = match;
    if (resource !== 'entries') {
      return jsonResponse(dayOf(resource, saved));
    }
    if (!entryId) {
      return create(body as Parameters<typeof create>[0]);
    }
    const item = saved.find(({ entry }) => entry.id === entryId);
    if (!item || (item.deleted && action !== 'restore')) {
      return errorResponse(404, 'not_found', 'No encontramos ese registro.');
    }
    if (method === 'DELETE') {
      item.deleted = true;
      return new Response(null, { status: 204 });
    }
    if (action === 'restore') {
      item.deleted = false;
    } else {
      update(item, body as Parameters<typeof update>[1]);
    }
    return jsonResponse({ ...item.entry, date: item.date, meal: item.meal });
  };
}
