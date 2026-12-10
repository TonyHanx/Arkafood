import { describe, expect, it } from 'vitest';

import { backToSearch, foodLinkState } from './navigation';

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
