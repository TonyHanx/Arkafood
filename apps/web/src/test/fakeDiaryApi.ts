import type { FoodDetail } from '../features/alimentos/api';
import type { DiaryDay, Placement } from '../features/diario/dayEntries';
import type { Meal } from '../features/diario/meals';
import type { SavedMeal } from '../features/diario/savedMeals';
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
/** An entry of the day the fake API was made for, or of another day. */
type InitialEntry = MealEntry & { date?: string };
type StoredMeal = { meal: SavedMeal; deleted: boolean };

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

/** A saved meal made of these entries; the foods in `archived` are no longer available. */
export function savedMealOf(
  id: string,
  name: string,
  entries: DiaryEntry[],
  archived: string[] = [],
): SavedMeal {
  const isAvailable = (entry: DiaryEntry) => !archived.includes(entry.food_id);
  return {
    id,
    name,
    items: entries.map((entry) => ({
      food_id: entry.food_id,
      food_name: entry.food_name,
      quantity_g: entry.quantity_g,
      servings: entry.servings,
      serving_label: entry.serving_label,
      serving_g: entry.serving_g,
      kcal: entry.kcal,
      protein_g: entry.protein_g,
      available: isAvailable(entry),
    })),
    totals: macrosOf(entries.filter(isAvailable)),
  };
}

export const DESAYUNO_GYM = savedMealOf('saved-desayuno', 'Desayuno de gym', [
  PAN_ENTRY,
  HUEVO_ENTRY,
]);

const SAVED_MEAL_NAME_TAKEN = 'Ya tienes una comida guardada con ese nombre.';

function sameName(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), 'es', { sensitivity: 'base' }) === 0;
}

const DIARY_PATH = /^\/api\/v1\/diary\/([^/]+)(?:\/([^/]+))?(?:\/(restore))?$/;
const SAVED_MEALS_PATH = /^\/api\/v1\/saved-meals(?:\/([^/]+))?(?:\/(restore|log))?$/;

/**
 * Answers like the diary and saved meal endpoints and remembers what changes. `initial` has
 * the entries of `date`, unless an entry says its own date.
 */
export function createDiaryApi(
  date: string,
  initial: InitialEntry[] = [],
  savedMeals: SavedMeal[] = [],
): FetchHandler {
  const saved: SavedEntry[] = initial.map((item) => ({ date, ...item, deleted: false }));
  const meals: StoredMeal[] = savedMeals.map((meal) => ({ meal, deleted: false }));

  function nextEntryId(): string {
    return `entry-${saved.length + 1}`;
  }

  function copy(toDate: string, { from_date, meal }: { from_date: string; meal?: Meal }) {
    const sources = saved.filter(
      (item) => item.date === from_date && !item.deleted && (!meal || item.meal === meal),
    );
    if (sources.length === 0) {
      return errorResponse(404, 'not_found', 'No hay registros para copiar.');
    }
    const copies = sources.map((source) => {
      const copied = { ...source, date: toDate, entry: { ...source.entry, id: nextEntryId() } };
      saved.push(copied);
      return { ...copied.entry, date: toDate, meal: copied.meal };
    });
    return jsonResponse(copies, 201);
  }

  function nameTaken(name: string, except?: string): Response | undefined {
    const taken = meals.some(
      ({ meal, deleted }) => !deleted && meal.id !== except && sameName(meal.name, name),
    );
    return taken
      ? errorResponse(409, 'conflict', SAVED_MEAL_NAME_TAKEN, { name: SAVED_MEAL_NAME_TAKEN })
      : undefined;
  }

  function saveMeal({ name, ...from }: { name: string; date: string; meal: Meal }): Response {
    const entries = saved
      .filter((item) => item.date === from.date && item.meal === from.meal && !item.deleted)
      .map(({ entry }) => entry);
    if (entries.length === 0) {
      return errorResponse(404, 'not_found', 'Esa comida no tiene alimentos para guardar.');
    }
    const meal = savedMealOf(`saved-${meals.length + 1}`, name, entries);
    meals.push({ meal, deleted: false });
    return jsonResponse(meal, 201);
  }

  function logMeal(stored: StoredMeal, body: { date: string; meal: Meal }): Response {
    const available = stored.meal.items.filter((item) => item.available);
    if (available.length === 0) {
      return errorResponse(409, 'conflict', 'Ninguno de sus alimentos sigue disponible.');
    }
    const entries = available.map((item) => {
      const food = FOODS.find(({ id }) => id === item.food_id) as FoodDetail;
      const amount =
        item.servings === null ? { quantity_g: item.quantity_g } : { servings: item.servings };
      const entry = entryOf(food, nextEntryId(), amount, {
        label: item.serving_label,
        grams: item.serving_g,
      });
      saved.push({ ...body, deleted: false, entry });
      return { ...entry, ...body };
    });
    const skipped = stored.meal.items
      .filter((item) => !item.available)
      .map(({ food_id, food_name }) => ({ food_id, food_name }));
    return jsonResponse({ entries, skipped }, 201);
  }

  function answerSavedMeals(
    id: string | undefined,
    action: string | undefined,
    method: string,
    body: unknown,
  ) {
    if (!id) {
      if (method === 'POST') {
        const data = body as Parameters<typeof saveMeal>[0];
        return nameTaken(data.name) ?? saveMeal(data);
      }
      const active = meals.filter(({ deleted }) => !deleted).map(({ meal }) => meal);
      return jsonResponse(active.sort((a, b) => a.name.localeCompare(b.name, 'es')));
    }
    const stored = meals.find(({ meal }) => meal.id === id);
    if (!stored || (stored.deleted && action !== 'restore')) {
      return errorResponse(404, 'not_found', 'No encontramos esa comida guardada.');
    }
    if (method === 'DELETE') {
      stored.deleted = true;
      return new Response(null, { status: 204 });
    }
    if (action === 'log') {
      return logMeal(stored, body as Parameters<typeof logMeal>[1]);
    }
    if (action === 'restore') {
      const taken = stored.deleted ? nameTaken(stored.meal.name) : undefined;
      if (taken) {
        return taken;
      }
      stored.deleted = false;
      return jsonResponse(stored.meal);
    }
    const { name } = body as { name: string };
    const taken = nameTaken(name, id);
    if (taken) {
      return taken;
    }
    stored.meal = { ...stored.meal, name };
    return jsonResponse(stored.meal);
  }

  function create(
    data: Amount & { date: string; meal: Meal; food_id: string; serving_id?: string },
  ): Response {
    const food = FOODS.find(({ id }) => id === data.food_id);
    if (!food) {
      return errorResponse(404, 'not_found', 'No encontramos ese alimento.');
    }
    const serving = food.extra_servings.find(({ id }) => id === data.serving_id);
    const entry = entryOf(food, nextEntryId(), data, serving);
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
    const savedMeal = SAVED_MEALS_PATH.exec(url.pathname);
    if (savedMeal) {
      return answerSavedMeals(savedMeal[1], savedMeal[2], method, body);
    }
    const match = DIARY_PATH.exec(url.pathname);
    if (!match) {
      return undefined;
    }
    const [, resource = '', entryId, action] = match;
    if (resource !== 'entries' && entryId === 'copy') {
      return copy(resource, body as Parameters<typeof copy>[1]);
    }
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
