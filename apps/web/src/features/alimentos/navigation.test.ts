import { describe, expect, it } from 'vitest';

import { MI_WHEY } from '../../test/fakeFoodsApi';
import {
  backToSearch,
  cameFromDetail,
  editLinkState,
  foodLinkState,
  foodToAdd,
  newFoodPath,
  newFoodState,
} from './navigation';

describe('backToSearch', () => {
  it('returns to the search a food was opened from', () => {
    expect(backToSearch(foodLinkState('?q=lomo&proteina=alta'))).toBe(
      '/agregar?q=lomo&proteina=alta',
    );
  });

  it.each([
    null,
    undefined,
    'texto',
    {},
    { backTo: 42 },
    { backTo: 'https://otro.sitio' },
    { backTo: '/agregarlo' },
  ])('falls back to the plain search page for %j', (state) => {
    expect(backToSearch(state)).toBe('/agregar');
  });
});

describe('newFoodPath', () => {
  it('carries the name that was searched for', () => {
    expect(newFoodPath('whey de chocolate')).toBe('/alimentos/nuevo?nombre=whey+de+chocolate');
    expect(newFoodPath()).toBe('/alimentos/nuevo');
  });
});

describe('foodToAdd', () => {
  it('finds the food just created in the router state', () => {
    expect(foodToAdd(newFoodState(MI_WHEY))).toBe(MI_WHEY);
  });

  it.each([null, undefined, {}, { foodToAdd: 'Mi whey' }, { foodToAdd: { id: 3 } }])(
    'ignores %j',
    (state) => {
      expect(foodToAdd(state)).toBeUndefined();
    },
  );
});

describe('cameFromDetail', () => {
  it('knows when the edit form was opened from the detail', () => {
    expect(cameFromDetail(editLinkState('/agregar?q=whey'))).toBe(true);
    expect(cameFromDetail(foodLinkState('?q=whey'))).toBe(false);
    expect(cameFromDetail(null)).toBe(false);
  });
});
