import { describe, expect, it } from 'vitest';

import { copyDay, mealCopied, mealNotCopied, repeatMeal, skippedFoods } from './texts';

describe('copy texts', () => {
  it('name the meal with its article and gender', () => {
    expect(repeatMeal('mid_morning', 120.4, true)).toBe(
      'Repetir la media mañana de ayer (120 kcal)',
    );
    expect(repeatMeal('lunch', 1042, false)).toBe(
      'Repetir el almuerzo del día anterior (1,042 kcal)',
    );
    expect(mealCopied('breakfast')).toBe('Desayuno copiado');
    expect(mealCopied('dinner')).toBe('Cena copiada');
    expect(mealNotCopied('dinner')).toBe('No se copió la cena.');
  });

  it('say which day is copied', () => {
    expect(copyDay(1316, true)).toBe('Copiar todo el día de ayer (1,316 kcal)');
    expect(copyDay(1316, false)).toBe('Copiar todo el día anterior (1,316 kcal)');
  });

  it('list the foods that stayed out', () => {
    expect(skippedFoods(['Mi whey'])).toBe('Mi whey ya no está disponible y no se agregó.');
    expect(skippedFoods(['Mi whey', 'Mi avena', 'Mi pan'])).toBe(
      'Mi whey, Mi avena y Mi pan ya no están disponibles y no se agregaron.',
    );
  });
});
