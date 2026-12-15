import { describe, expect, it } from 'vitest';

import { emptyDay, HUEVO_ENTRY, LOMO_ENTRY, PAN_ENTRY } from '../../test/fakeDiaryApi';
import { withEntry, withoutEntry, type DiaryDay } from './dayEntries';

const EMPTY = emptyDay('2026-09-24');
const PAN = { meal: 'breakfast', index: 0, entry: PAN_ENTRY } as const;
const HUEVO = { meal: 'breakfast', index: 1, entry: HUEVO_ENTRY } as const;
const BREAKFAST = withEntry(withEntry(EMPTY, PAN), HUEVO);

function mealOf(day: DiaryDay, name: string) {
  return day.meals.find(({ meal }) => meal === name);
}

describe('withEntry', () => {
  it('adds up the meal, the day and what is left, like the spec example', () => {
    expect(mealOf(BREAKFAST, 'breakfast')?.totals).toEqual({
      kcal: 273.8,
      protein_g: 12.7,
      carbs_g: 32,
      fat_g: 10.1,
    });
    expect(BREAKFAST.totals.kcal).toBe(273.8);
    expect(BREAKFAST.remaining?.kcal).toBe(3006.2);
  });

  it('moves an entry between meals and updates both subtotals', () => {
    const moved = withEntry(BREAKFAST, { ...PAN, meal: 'lunch' });

    expect(mealOf(moved, 'breakfast')?.totals.kcal).toBe(98);
    expect(mealOf(moved, 'lunch')?.totals.kcal).toBe(175.8);
    expect(moved.totals).toEqual(BREAKFAST.totals);
  });

  it('changes nothing when it is repeated', () => {
    expect(withEntry(BREAKFAST, HUEVO)).toEqual(BREAKFAST);
  });
});

describe('protein', () => {
  it('is broken down like the API does it', () => {
    const day = withEntry(BREAKFAST, { meal: 'lunch', index: 0, entry: LOMO_ENTRY });

    expect(day.protein).toEqual({
      animal_g: 41.6,
      plant_g: 17.5,
      animal_pct: 70,
      per_meal_reference_g: 30,
      by_meal: [
        { meal: 'breakfast', protein_g: 12.7 },
        { meal: 'lunch', protein_g: 46.4 },
      ],
      top_foods: [
        { food_id: LOMO_ENTRY.food_id, name: LOMO_ENTRY.food_name, protein_g: 46.4 },
        { food_id: HUEVO_ENTRY.food_id, name: 'Huevo frito', protein_g: 6.8 },
        { food_id: PAN_ENTRY.food_id, name: 'Pan francés', protein_g: 5.9 },
      ],
    });
  });
});

describe('withoutEntry', () => {
  it('is undone by placing the entry where it was', () => {
    const without = withoutEntry(BREAKFAST, PAN_ENTRY.id);

    expect(without.totals.kcal).toBe(98);
    expect(withEntry(without, PAN)).toEqual(BREAKFAST);
  });

  it('leaves exact zeros in an empty day', () => {
    const empty = withoutEntry(withoutEntry(BREAKFAST, PAN_ENTRY.id), HUEVO_ENTRY.id);

    expect(empty).toEqual(EMPTY);
  });
});
