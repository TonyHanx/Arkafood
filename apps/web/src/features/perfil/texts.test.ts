import { describe, expect, it } from 'vitest';

import { CASE_A_PREVIEW } from '../../test/fakeAccountApi';
import { explainKcal, explainMacros, macrosSumSummary } from './texts';

const CASE_A = { goal: 'gain', goal_rate_kg_week: 0.25, protein_g_per_kg: 1.8 } as const;
const CASE_B_PREVIEW = {
  ...CASE_A_PREVIEW,
  tdee: 1435.8,
  adjustment: -358.95,
  kcal: 1200,
  floor_applied: true,
};

describe('explainKcal', () => {
  it('tells how much the goal adds', () => {
    expect(explainKcal(CASE_A_PREVIEW, CASE_A)).toBe(
      'Gastas unas 3,008 kcal al día; sumamos 275 para subir 0.25 kg por semana.',
    );
  });

  it('tells how much the goal takes away', () => {
    const preview = { ...CASE_A_PREVIEW, adjustment: -550 };
    const inputs = { ...CASE_A, goal: 'lose', goal_rate_kg_week: 0.5 } as const;

    expect(explainKcal(preview, inputs)).toBe(
      'Gastas unas 3,008 kcal al día; restamos 550 para bajar 0.5 kg por semana.',
    );
  });

  it('does not promise the chosen rate when the adjustment was limited', () => {
    const preview = { ...CASE_A_PREVIEW, adjustment: 451.2 };

    expect(explainKcal(preview, { ...CASE_A, goal_rate_kg_week: 0.5 })).toBe(
      'Gastas unas 3,008 kcal al día; sumamos 451, el máximo recomendable para ti.',
    );
  });

  it('explains the safety floor of case B', () => {
    const inputs = { goal: 'lose', goal_rate_kg_week: 0.5, protein_g_per_kg: 2 } as const;

    expect(explainKcal(CASE_B_PREVIEW, inputs)).toBe(
      'Gastas unas 1,436 kcal al día. No te conviene comer menos de 1,200 kcal, así que tu meta no baja de ahí.',
    );
  });

  it('keeps it short to maintain the weight', () => {
    const preview = { ...CASE_A_PREVIEW, adjustment: 0 };
    const inputs = { goal: 'maintain', goal_rate_kg_week: 0, protein_g_per_kg: 1.6 } as const;

    expect(explainKcal(preview, inputs)).toBe(
      'Gastas unas 3,008 kcal al día; con eso mantienes tu peso.',
    );
  });
});

describe('explainMacros', () => {
  it('gives the real share of fat, also when its minimum was used', () => {
    expect(explainMacros(CASE_A_PREVIEW, CASE_A).fat_g).toBe('El 25 % de tus kcal.');
    expect(explainMacros({ ...CASE_A_PREVIEW, fat_g: 120 }, CASE_A).fat_g).toBe(
      'El 33 % de tus kcal.',
    );
  });
});

describe('macrosSumSummary', () => {
  it('compares the sum with the target', () => {
    expect(macrosSumSummary(2965, 3000)).toBe('Tus macros suman 2,965 kcal: 35 menos que tu meta.');
    expect(macrosSumSummary(3100, 3000)).toBe('Tus macros suman 3,100 kcal: 100 más que tu meta.');
    expect(macrosSumSummary(3000, 3000)).toBe('Tus macros suman 3,000 kcal, igual que tu meta.');
  });
});
