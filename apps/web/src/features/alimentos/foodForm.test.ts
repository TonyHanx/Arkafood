import { describe, expect, it } from 'vitest';

import { MI_WHEY, PECHUGA } from '../../test/fakeFoodsApi';
import {
  editFoodValues,
  expectedKcal,
  type FoodFormInput,
  foodSchema,
  labelPreview,
  looksHighProtein,
  newFoodValues,
  toFoodInput,
} from './foodForm';

const WHEY_LABEL: FoodFormInput = {
  ...newFoodValues('Mi whey'),
  category_id: 'suplementos',
  serving_label: '1 scoop',
  serving_g: '33',
  kcal: '120',
  protein_g: '24',
  carbs_g: '3',
  fat_g: '1,5',
  protein_source: 'animal',
};

function errorsOf(values: FoodFormInput) {
  const result = foodSchema.safeParse(values);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map(({ path, message }) => [path.join('.'), message]));
}

describe('foodSchema', () => {
  it('reads a label as the API wants it, with zero fiber and alcohol when left empty', () => {
    expect(toFoodInput(foodSchema.parse(WHEY_LABEL), false)).toEqual({
      name: 'Mi whey',
      category_id: 'suplementos',
      serving_label: '1 scoop',
      serving_g: 33,
      nutrients_per: 'serving',
      kcal: 120,
      protein_g: 24,
      carbs_g: 3,
      fat_g: 1.5,
      fiber_g: 0,
      alcohol_g: 0,
      animal_protein_pct: 100,
      extra_servings: [],
      confirm_kcal_mismatch: false,
    });
  });

  it.each([
    ['vegetal', '', 0],
    ['mixta', '35', 35],
  ] as const)('a %s source sends %s %% of animal protein', (source, percent, expected) => {
    const values = { ...WHEY_LABEL, protein_source: source, animal_pct: percent };

    expect(foodSchema.parse(values).animal_protein_pct).toBe(expected);
  });

  it('asks where the protein comes from, unless there is none', () => {
    expect(errorsOf({ ...WHEY_LABEL, protein_source: null })).toEqual({
      protein_source: 'Elige de dónde viene la proteína.',
    });
    expect(foodSchema.parse({ ...WHEY_LABEL, protein_g: '0', protein_source: null })).toMatchObject(
      { animal_protein_pct: 0 },
    );
  });

  it('a mixed source needs its share between 1 and 99 %', () => {
    expect(errorsOf({ ...WHEY_LABEL, protein_source: 'mixta', animal_pct: '100' })).toEqual({
      animal_pct: 'Debe estar entre 1 y 99 %.',
    });
  });

  it('puts each problem next to its field', () => {
    const values: FoodFormInput = {
      ...newFoodValues(),
      serving_g: '0',
      kcal: 'mucho',
      fiber_g: '1.234',
      extra_servings: [{ label: ' ', grams: '6000' }],
    };

    expect(errorsOf(values)).toEqual({
      name: 'Este campo es obligatorio.',
      category_id: 'Elige una categoría.',
      serving_label: 'Este campo es obligatorio.',
      serving_g: 'Debe estar entre 0.1 y 5,000 g.',
      kcal: 'Escribe solo números.',
      protein_g: 'Este campo es obligatorio.',
      carbs_g: 'Este campo es obligatorio.',
      fat_g: 'Este campo es obligatorio.',
      fiber_g: 'Usa como máximo 2 decimales.',
      'extra_servings.0.label': 'Este campo es obligatorio.',
      'extra_servings.0.grams': 'Debe estar entre 0.1 y 5,000 g.',
    });
  });
});

describe('editFoodValues', () => {
  it('opens a saved food per 100 g, as it is kept, with its extra servings', () => {
    const values = editFoodValues(MI_WHEY);

    expect(values).toMatchObject({
      nutrients_per: '100g',
      kcal: '363.6',
      protein_g: '72.73',
      fiber_g: '',
      protein_source: 'animal',
      extra_servings: [{ label: '1 cucharada', grams: '10' }],
    });
    expect(foodSchema.parse(values)).toMatchObject({ kcal: 363.6, animal_protein_pct: 100 });
  });

  it('keeps the share of a mixed food', () => {
    const values = editFoodValues({ ...PECHUGA, animal_protein_pct: 60 });

    expect(values).toMatchObject({ protein_source: 'mixta', animal_pct: '60' });
  });
});

describe('labelPreview', () => {
  it('takes a label per serving to 100 g', () => {
    const preview = labelPreview(WHEY_LABEL);

    expect(preview?.perServing).toMatchObject({ kcal: 120, protein_g: 24, fat_g: 1.5 });
    expect(preview?.per100g.kcal).toBeCloseTo(363.64, 2);
    expect(preview?.per100g.protein_g).toBeCloseTo(72.73, 2);
  });

  it('takes a label per 100 g to the serving', () => {
    const preview = labelPreview({ ...WHEY_LABEL, nutrients_per: '100g' });

    expect(preview?.per100g.kcal).toBe(120);
    expect(preview?.perServing.kcal).toBeCloseTo(39.6, 2);
  });

  it.each([{ serving_g: '' }, { serving_g: '0' }, { kcal: '' }, { fiber_g: 'x' }])(
    'waits for every number with %j',
    (change) => {
      expect(labelPreview({ ...WHEY_LABEL, ...change })).toBeUndefined();
    },
  );
});

describe('expectedKcal', () => {
  it('counts the fiber inside the carbs at 2 kcal per gram', () => {
    const values = { kcal: 0, protein_g: 10, carbs_g: 30, fat_g: 5, fiber_g: 10, alcohol_g: 1 };

    expect(expectedKcal(values)).toBe(40 + 80 + 20 + 45 + 7);
  });
});

describe('looksHighProtein', () => {
  it.each([
    ['399', '25', true],
    ['400', '25', false],
    ['399', '24.9', false],
    ['0', '100', false],
  ])('%s kcal and 20 g of protein per 100 g, in %s g', (kcal, servingG, expected) => {
    const values = { ...WHEY_LABEL, nutrients_per: '100g' as const, kcal, protein_g: '20' };
    const preview = labelPreview({ ...values, serving_g: servingG });

    expect(preview && looksHighProtein(preview)).toBe(expected);
  });
});
