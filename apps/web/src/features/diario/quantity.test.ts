import { describe, expect, it } from 'vitest';

import { LOMO_SALTADO, MI_WHEY } from '../../test/fakeFoodsApi';
import {
  amountInGrams,
  convertAmount,
  foodPortion,
  lastAmountChoice,
  nutrientsFor,
  parseAmount,
  servingsToGrams,
  stepServings,
} from './quantity';

describe('servingsToGrams', () => {
  it.each([
    [2, 30, 60],
    [0.25, 22.5, 5.6],
    [0.5, 30.5, 15.3],
    [0.35, 1.5, 0.5],
    [1.15, 35, 40.3],
  ])('%d servings of %d g weigh %d g, like in the API', (servings, servingG, grams) => {
    expect(servingsToGrams(servings, servingG)).toBe(grams);
  });
});

describe('nutrientsFor', () => {
  it('scales from the grams the values are given for', () => {
    const dish = nutrientsFor(foodPortion(LOMO_SALTADO), 598);

    expect(dish.kcal).toBeCloseTo(1042.31, 2);
    expect(dish.protein_g).toBeCloseTo(46.4, 2);
  });
});

describe('parseAmount', () => {
  it('reads servings and grams', () => {
    expect(parseAmount('servings', '1,5', 30)).toEqual({ amount: { servings: 1.5 } });
    expect(parseAmount('grams', '45.5', 30)).toEqual({ amount: { quantity_g: 45.5 } });
  });

  it.each([
    ['servings', '', 30, 'Este campo es obligatorio.'],
    ['servings', '0', 30, 'Debe estar entre 0.01 y 999.99 porciones.'],
    ['servings', '1.255', 30, 'Usa como máximo 2 decimales.'],
    ['servings', '200', 30, 'La cantidad debe estar entre 0.1 y 5,000 g.'],
    ['servings', '0.01', 4, 'La cantidad debe estar entre 0.1 y 5,000 g.'],
    ['grams', '5001', 30, 'Debe estar entre 0.1 y 5,000 g.'],
    ['grams', 'dos', 30, 'Escribe solo números.'],
  ] as const)('rejects %s "%s" of %d g', (unit, text, servingG, message) => {
    expect(parseAmount(unit, text, servingG)).toEqual({ error: message });
  });
});

describe('convertAmount', () => {
  it('keeps the quantity when the unit changes', () => {
    expect(convertAmount({ servings: 2 }, 'grams', 30)).toBe('60');
    expect(convertAmount({ quantity_g: 45 }, 'servings', 30)).toBe('1.5');
    expect(convertAmount({ quantity_g: 100 }, 'servings', 30)).toBe('3.33');
  });

  it('never leaves zero servings', () => {
    expect(convertAmount({ quantity_g: 1 }, 'servings', 598)).toBe('0.01');
  });
});

describe('stepServings', () => {
  it.each([
    [1, 1, 1.5],
    [1, -1, 0.5],
    [0.75, 1, 1],
    [0.75, -1, 0.5],
    [0.5, -1, 0.5],
  ] as const)('from %d in direction %d goes to %d', (servings, direction, expected) => {
    expect(stepServings(servings, direction)).toBe(expected);
  });
});

describe('amountInGrams', () => {
  it('takes grams as they are', () => {
    expect(amountInGrams({ quantity_g: 45.5 }, 30)).toBe(45.5);
  });
});

describe('foodPortion', () => {
  it('uses an extra serving in place of the typical one', () => {
    const spoon = MI_WHEY.extra_servings[0];

    expect(foodPortion(MI_WHEY, spoon)).toMatchObject({
      servingLabel: '1 cucharada',
      servingG: 10,
    });
    expect(foodPortion(MI_WHEY)).toMatchObject({ servingLabel: '1 scoop', servingG: 33 });
  });
});

describe('lastAmountChoice', () => {
  const spoon = MI_WHEY.extra_servings[0];

  it('starts at one serving without a last time', () => {
    expect(lastAmountChoice(MI_WHEY)).toEqual({ unit: 'servings', text: '1' });
  });

  it('repeats the servings of the typical serving or of an extra one', () => {
    const typical = { quantity_g: 49.5, servings: 1.5, serving_label: '1 scoop', serving_g: 33 };
    const spoons = { quantity_g: 20, servings: 2, serving_label: '1 cucharada', serving_g: 10 };

    expect(lastAmountChoice(MI_WHEY, typical)).toEqual({ unit: 'servings', text: '1.5' });
    expect(lastAmountChoice(MI_WHEY, spoons)).toEqual({
      serving: spoon,
      unit: 'servings',
      text: '2',
    });
  });

  it.each([
    [
      'logged in grams',
      { quantity_g: 45, servings: null, serving_label: '1 scoop', serving_g: 33 },
    ],
    ['a serving now gone', { quantity_g: 30, servings: 1, serving_label: '1 taza', serving_g: 30 }],
    [
      'a serving that changed',
      { quantity_g: 35, servings: 1, serving_label: '1 scoop', serving_g: 35 },
    ],
  ])('uses the same grams for %s', (_, last) => {
    expect(lastAmountChoice(MI_WHEY, last)).toEqual({
      unit: 'grams',
      text: String(last.quantity_g),
    });
  });
});
