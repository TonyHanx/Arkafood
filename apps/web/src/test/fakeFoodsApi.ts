import type {
  FoodCategory,
  FoodDetail,
  FoodInput,
  FoodPage,
  FoodSummary,
  RecentFood,
} from '../features/alimentos/api';
import type { FetchHandler } from './mockFetch';
import { errorResponse, jsonResponse } from './responses';

export const CATEGORIES: FoodCategory[] = [
  { id: 'platos_fondo', name: 'Platos de fondo', sort_order: 1 },
  { id: 'carnes_aves', name: 'Carnes, aves y vísceras', sort_order: 9 },
  { id: 'bebidas', name: 'Bebidas', sort_order: 19 },
  { id: 'suplementos', name: 'Suplementos', sort_order: 20 },
];

const NO_ALCOHOL = { alcohol_g: 0 };
/** What every food of the catalog says to a user who has not marked it. */
const UNMARKED = { is_favorite: false, extra_servings: [] };

export const LOMO_SALTADO: FoodDetail = {
  id: '0b1956b2-7d0d-4529-8879-b1b9c4eb51d2',
  name: 'Lomo saltado con arroz y papas fritas',
  category_id: 'platos_fondo',
  serving_label: '1 plato',
  serving_g: 598,
  high_protein: false,
  protein_group: 'mixta',
  per_100g: {
    kcal: 174.3,
    protein_g: 7.76,
    carbs_g: 18.78,
    fat_g: 7.56,
    fiber_g: 1.31,
    ...NO_ALCOHOL,
  },
  per_serving: {
    kcal: 1042.31,
    protein_g: 46.4,
    carbs_g: 112.3,
    fat_g: 45.21,
    fiber_g: 7.83,
    ...NO_ALCOHOL,
  },
  state: 'preparado',
  animal_protein_pct: 75,
  data_origin: 'receta',
  notes: null,
  is_archived: false,
  ...UNMARKED,
  components: [
    {
      position: 1,
      food_id: 'da7562bd-336c-4436-9cc3-568ecec8184f',
      name: 'Bistec de res a la plancha',
      grams: 120,
    },
    {
      position: 2,
      food_id: 'd7b667de-a713-492d-b9d1-24df04917e97',
      name: 'Cebolla roja',
      grams: 70,
    },
    { position: 3, food_id: '200a14c1-5237-4635-8cde-460f8b28bbd3', name: 'Tomate', grams: 70 },
    {
      position: 4,
      food_id: '9d73e2db-def1-4142-b8c1-1558e0761646',
      name: 'Ají amarillo (fresco o en pasta, sin aceite)',
      grams: 10,
    },
    {
      position: 5,
      food_id: '78e7373e-d65d-48c7-8c3b-5a7544ac8f3c',
      name: 'Sillao (salsa de soya)',
      grams: 15,
    },
    {
      position: 6,
      food_id: '12f34874-3109-4498-9b9e-d84ee05750d5',
      name: 'Aceite vegetal',
      grams: 10,
    },
    { position: 7, food_id: 'a08c7c6e-05f2-456e-a18e-863d762322a4', name: 'Culantro', grams: 3 },
    {
      position: 8,
      food_id: '4dcb75b3-0c6a-45c6-8015-5ee301bc3f1d',
      name: 'Papas fritas (tipo pollería)',
      grams: 120,
    },
    {
      position: 9,
      food_id: 'ab1ace4a-024d-41ce-9756-f91f5ee83ec7',
      name: 'Arroz blanco graneado (con ajo y aceite)',
      grams: 180,
    },
  ],
};

export const PECHUGA: FoodDetail = {
  id: 'e8095fcc-11d6-4de5-a048-55d316d1c2c0',
  name: 'Pechuga de pollo sin piel (cruda)',
  category_id: 'carnes_aves',
  serving_label: '1 filete',
  serving_g: 150,
  high_protein: true,
  protein_group: 'animal',
  per_100g: { kcal: 120, protein_g: 22.5, carbs_g: 0, fat_g: 2.6, fiber_g: 0, ...NO_ALCOHOL },
  per_serving: { kcal: 180, protein_g: 33.75, carbs_g: 0, fat_g: 3.9, fiber_g: 0, ...NO_ALCOHOL },
  state: 'crudo',
  animal_protein_pct: 100,
  data_origin: 'referencia',
  notes: null,
  is_archived: false,
  ...UNMARKED,
  components: [],
};

export const CERVEZA: FoodDetail = {
  id: '75a0cb57-9f69-4551-901b-1635dd3f3bd1',
  name: 'Cerveza rubia',
  category_id: 'bebidas',
  serving_label: '1 lata (355 ml)',
  serving_g: 355,
  high_protein: false,
  protein_group: null,
  per_100g: { kcal: 43, protein_g: 0.5, carbs_g: 3.6, fat_g: 0, fiber_g: 0, alcohol_g: 3.9 },
  per_serving: {
    kcal: 152.65,
    protein_g: 1.78,
    carbs_g: 12.78,
    fat_g: 0,
    fiber_g: 0,
    alcohol_g: 13.85,
  },
  state: 'bebida',
  animal_protein_pct: 0,
  data_origin: 'referencia',
  notes: 'Nota de prueba para la ficha.',
  is_archived: false,
  ...UNMARKED,
  components: [],
};

const NOT_A_RECIPE = { notes: null, is_archived: false, components: [], ...UNMARKED };

export const PAN_FRANCES: FoodDetail = {
  id: '3c0b6a2e-51f7-4f0f-8c57-9f2c5f1b7a01',
  name: 'Pan francés',
  category_id: 'cereales',
  serving_label: '1 unidad',
  serving_g: 30,
  high_protein: false,
  protein_group: 'vegetal',
  per_100g: { kcal: 293, protein_g: 9.9, carbs_g: 52.7, fat_g: 4.3, fiber_g: 2.3, ...NO_ALCOHOL },
  per_serving: {
    kcal: 87.9,
    protein_g: 2.97,
    carbs_g: 15.81,
    fat_g: 1.29,
    fiber_g: 0.69,
    ...NO_ALCOHOL,
  },
  state: 'procesado',
  animal_protein_pct: 0,
  data_origin: 'estimado',
  ...NOT_A_RECIPE,
};

export const HUEVO_FRITO: FoodDetail = {
  id: '3c0b6a2e-51f7-4f0f-8c57-9f2c5f1b7a02',
  name: 'Huevo frito',
  category_id: 'huevos',
  serving_label: '1 unidad',
  serving_g: 50,
  high_protein: true,
  protein_group: 'animal',
  per_100g: { kcal: 196, protein_g: 13.6, carbs_g: 0.8, fat_g: 15, fiber_g: 0, ...NO_ALCOHOL },
  per_serving: { kcal: 98, protein_g: 6.8, carbs_g: 0.4, fat_g: 7.5, fiber_g: 0, ...NO_ALCOHOL },
  state: 'frito',
  animal_protein_pct: 100,
  data_origin: 'referencia',
  ...NOT_A_RECIPE,
};

export const FOODS = [LOMO_SALTADO, PECHUGA, CERVEZA];

/** `count` plain foods in one category, to fill more than one page of results. */
export function manyFoods(count: number): FoodDetail[] {
  return Array.from({ length: count }, (_, index) => ({
    ...CERVEZA,
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    name: `Bebida de prueba ${index + 1}`,
  }));
}

/** "Mi whey" as its owner created it: 33 g scoops with a spoon as an extra serving. */
export const MI_WHEY: FoodDetail = {
  id: '6f2b8c1e-4d3a-4b5c-9e7f-0a1b2c3d4e5f',
  name: 'Mi whey',
  category_id: 'suplementos',
  serving_label: '1 scoop',
  serving_g: 33,
  high_protein: true,
  protein_group: 'animal',
  per_100g: {
    kcal: 363.6,
    protein_g: 72.73,
    carbs_g: 9.09,
    fat_g: 4.55,
    fiber_g: 0,
    ...NO_ALCOHOL,
  },
  per_serving: { kcal: 119.99, protein_g: 24, carbs_g: 3, fat_g: 1.5, fiber_g: 0, ...NO_ALCOHOL },
  state: 'procesado',
  animal_protein_pct: 100,
  data_origin: 'usuario',
  notes: null,
  is_archived: false,
  is_favorite: false,
  extra_servings: [{ id: 'b1c2d3e4-f5a6-4b7c-8d9e-0f1a2b3c4d5e', label: '1 cucharada', grams: 10 }],
  components: [],
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FOOD_PATH = /^\/api\/v1\/foods\/([^/]+)(?:\/(restore|favorite))?$/;
const NOT_FOUND = () => errorResponse(404, 'not_found', 'No encontramos ese alimento.');
const NUTRIENTS = ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'alcohol_g'] as const;

export function toSummary(food: FoodDetail): FoodSummary {
  const { id, name, category_id, serving_label, serving_g, high_protein, protein_group } = food;
  const { animal_protein_pct, per_100g, per_serving, is_favorite, extra_servings } = food;
  const { data_origin } = food;
  return {
    id,
    name,
    category_id,
    serving_label,
    serving_g,
    high_protein,
    protein_group,
    animal_protein_pct,
    per_100g,
    per_serving,
    is_favorite,
    extra_servings,
    data_origin,
  };
}

function round(value: number, places: number): number {
  return Number(value.toFixed(places));
}

/** A plain version of what the API saves: no checks, only the conversion to 100 g. */
function fromInput(id: string, input: FoodInput, before?: FoodDetail): FoodDetail {
  const servingG = Number(input.serving_g);
  const labelGrams = input.nutrients_per === 'serving' ? servingG : 100;
  const valuesFor = (grams: number, places: number) =>
    Object.fromEntries(
      NUTRIENTS.map((name) => [
        name,
        round((Number(input[name] ?? 0) * grams) / labelGrams, places),
      ]),
    ) as FoodDetail['per_100g'];
  return {
    ...MI_WHEY,
    id,
    name: input.name,
    category_id: input.category_id,
    serving_label: input.serving_label,
    serving_g: servingG,
    animal_protein_pct: input.animal_protein_pct,
    per_100g: valuesFor(100, 2),
    per_serving: valuesFor(servingG, 2),
    is_favorite: before?.is_favorite ?? false,
    extra_servings: (input.extra_servings ?? []).map(({ label, grams }, index) => ({
      id: `${id.slice(0, 24)}${String(index + 1).padStart(12, '0')}`,
      label,
      grams: Number(grams),
    })),
  };
}

type FoodsApiOptions = {
  foods?: FoodDetail[];
  recent?: RecentFood[];
};

/**
 * Answers like the foods endpoints of the API, with a plain substring search, and remembers
 * the foods created, edited, archived and marked as favorites.
 */
export function createFoodsApi({ foods = FOODS, recent = [] }: FoodsApiOptions = {}) {
  const saved = foods.map((food) => ({ ...food }));
  let created = 0;

  function find(id: string) {
    return saved.find((food) => food.id === id);
  }

  function searchPage(params: URLSearchParams): FoodPage {
    const query = (params.get('q') ?? '').toLowerCase();
    const category = params.get('category');
    const matches = saved.filter(
      (food) =>
        !food.is_archived &&
        food.name.toLowerCase().includes(query) &&
        (!category || food.category_id === category) &&
        (params.get('high_protein') !== 'true' || food.high_protein) &&
        (params.get('favorite') !== 'true' || food.is_favorite) &&
        (params.get('mine') !== 'true' || food.data_origin === 'usuario'),
    );
    const limit = Number(params.get('limit') ?? 20);
    const offset = Number(params.get('offset') ?? 0);
    return {
      items: matches.slice(offset, offset + limit).map(toSummary),
      total: matches.length,
      limit,
      offset,
    };
  }

  function nameTaken(name: string, exceptId?: string) {
    return saved.some(
      (food) =>
        food.data_origin === 'usuario' &&
        !food.is_archived &&
        food.id !== exceptId &&
        food.name.toLowerCase() === name.toLowerCase(),
    );
  }

  function save(input: FoodInput, before?: FoodDetail): Response {
    if (nameTaken(input.name, before?.id)) {
      const message = 'Ya tienes un alimento con ese nombre.';
      return errorResponse(409, 'conflict', message, { name: message });
    }
    if (before) {
      Object.assign(before, fromInput(before.id, input, before));
      return jsonResponse(before);
    }
    created += 1;
    const food = fromInput(`a0000000-0000-4000-8000-${String(created).padStart(12, '0')}`, input);
    saved.push(food);
    return jsonResponse(food, 201);
  }

  const handler: FetchHandler = (url, { method, body }) => {
    if (!url.pathname.startsWith('/api/v1/foods')) {
      return undefined;
    }
    if (url.pathname === '/api/v1/foods/categories') {
      return jsonResponse(CATEGORIES);
    }
    if (url.pathname === '/api/v1/foods/recent') {
      return jsonResponse(recent.filter(({ id }) => !find(id)?.is_archived));
    }
    if (url.pathname === '/api/v1/foods') {
      return method === 'POST'
        ? save(body as FoodInput)
        : jsonResponse(searchPage(url.searchParams));
    }
    const [, id = '', action] = FOOD_PATH.exec(url.pathname) ?? [];
    if (!UUID_PATTERN.test(id)) {
      return errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
        food_id: 'Debe ser un identificador válido.',
      });
    }
    const food = find(id);
    if (!food) {
      return NOT_FOUND();
    }
    if (action === 'favorite') {
      food.is_favorite = method === 'PUT';
      return new Response(null, { status: 204 });
    }
    if (action === 'restore') {
      food.is_archived = false;
      return jsonResponse(food);
    }
    if (method === 'PUT') {
      return save(body as FoodInput, food);
    }
    if (method === 'DELETE') {
      food.is_archived = true;
      return new Response(null, { status: 204 });
    }
    return jsonResponse(food);
  };

  return { handler, saved };
}

/** A food of the list of Recientes, with the amount of its last entry. */
export function recentFood(food: FoodDetail, lastAmount: RecentFood['last_amount']): RecentFood {
  return { ...toSummary(food), last_amount: lastAmount };
}
