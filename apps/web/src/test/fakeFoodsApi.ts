import type { FoodCategory, FoodDetail, FoodPage, FoodSummary } from '../features/alimentos/api';
import { errorResponse, jsonResponse } from './responses';

export const CATEGORIES: FoodCategory[] = [
  { id: 'platos_fondo', name: 'Platos de fondo', sort_order: 1 },
  { id: 'carnes_aves', name: 'Carnes, aves y vísceras', sort_order: 9 },
  { id: 'bebidas', name: 'Bebidas', sort_order: 19 },
];

const NO_ALCOHOL = { alcohol_g: 0 };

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
  components: [],
};

const NOT_A_RECIPE = { notes: null, is_archived: false, components: [] };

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

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function toSummary(food: FoodDetail): FoodSummary {
  const { id, name, category_id, serving_label, serving_g, high_protein, protein_group } = food;
  const { animal_protein_pct, per_100g, per_serving } = food;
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
  };
}

function searchPage(foods: FoodDetail[], params: URLSearchParams): FoodPage {
  const query = (params.get('q') ?? '').toLowerCase();
  const category = params.get('category');
  const highProteinOnly = params.get('high_protein') === 'true';
  const matches = foods.filter(
    (food) =>
      food.name.toLowerCase().includes(query) &&
      (!category || food.category_id === category) &&
      (!highProteinOnly || food.high_protein),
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

/** Answers like the foods endpoints of the API, with a plain substring search. */
export function respondWithFoods(url: URL, foods: FoodDetail[]): Response | undefined {
  if (!url.pathname.startsWith('/api/v1/foods')) {
    return undefined;
  }
  if (url.pathname === '/api/v1/foods/categories') {
    return jsonResponse(CATEGORIES);
  }
  if (url.pathname === '/api/v1/foods') {
    return jsonResponse(searchPage(foods, url.searchParams));
  }
  const id = url.pathname.replace('/api/v1/foods/', '');
  if (!UUID_PATTERN.test(id)) {
    return errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
      food_id: 'Debe ser un identificador válido.',
    });
  }
  const food = foods.find((candidate) => candidate.id === id);
  return food
    ? jsonResponse(food)
    : errorResponse(404, 'not_found', 'No encontramos ese alimento.');
}

export function respondLikeFoodsApi(url: URL): Response | undefined {
  return respondWithFoods(url, FOODS);
}
