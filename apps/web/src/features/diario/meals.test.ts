import { describe, expect, it } from 'vitest';

import { MEALS, mealFromSlug, suggestedMeal } from './meals';

describe('suggestedMeal', () => {
  it.each([
    ['00:00', 'breakfast'],
    ['10:29', 'breakfast'],
    ['10:30', 'mid_morning'],
    ['12:29', 'mid_morning'],
    ['12:30', 'lunch'],
    ['15:59', 'lunch'],
    ['16:00', 'afternoon_snack'],
    ['18:59', 'afternoon_snack'],
    ['19:00', 'dinner'],
    ['23:59', 'dinner'],
  ])('at %s in Lima it is %s', (time, meal) => {
    expect(suggestedMeal(new Date(`2026-09-24T${time}:00-05:00`))).toBe(meal);
  });
});

describe('mealFromSlug', () => {
  it('reads every meal from the URL', () => {
    expect(MEALS.map(({ slug }) => mealFromSlug(slug))).toEqual(MEALS.map(({ meal }) => meal));
  });

  it('ignores anything else', () => {
    expect(mealFromSlug('brunch')).toBeUndefined();
    expect(mealFromSlug(null)).toBeUndefined();
  });
});
