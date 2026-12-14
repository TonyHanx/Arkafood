import { describe, expect, it } from 'vitest';

import { addPath, dayFromParams, dayPath, mealFromParams } from './navigation';

const TODAY = '2026-09-24';

describe('diary links', () => {
  it('leaves today out of the URL', () => {
    expect(dayPath(TODAY, TODAY)).toBe('/');
    expect(addPath('lunch', TODAY, TODAY)).toBe('/agregar?comida=almuerzo');
  });

  it('keeps any other day', () => {
    expect(dayPath('2026-09-23', TODAY)).toBe('/?fecha=2026-09-23');
    expect(addPath('mid_morning', '2026-09-23', TODAY)).toBe(
      '/agregar?comida=media-manana&fecha=2026-09-23',
    );
  });

  it('reads back what it writes', () => {
    const params = new URL(addPath('dinner', '2026-09-23', TODAY), 'http://localhost').searchParams;

    expect(dayFromParams(params, TODAY)).toBe('2026-09-23');
    expect(mealFromParams(params)).toBe('dinner');
  });

  it.each(['', 'fecha=ayer', 'fecha=2026-02-30', 'fecha=2026-09-25'])(
    'opens today for "%s"',
    (query) => {
      expect(dayFromParams(new URLSearchParams(query), TODAY)).toBe(TODAY);
    },
  );
});
