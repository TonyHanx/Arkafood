import type { Opcion } from '../../components/GrupoOpciones';
import { formatKcal, formatKcalNumber, formatNumber, formatPercent } from '../../lib/format';
import type { ActivityLevel, Goal, Profile, Sex, TargetsPreview } from './api';

const KCAL_PER_WEEKLY_KG = 1100;
const KCAL_PER_FAT_GRAM = 9;

function toOptions(labels: Record<string, string>): Opcion[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

export const SEX_LABELS: Record<Sex, string> = { male: 'Masculino', female: 'Femenino' };

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Poco o nada de ejercicio',
  light: 'Ejercicio 1 a 3 días por semana',
  moderate: 'Ejercicio 3 a 5 días por semana',
  high: 'Ejercicio intenso 6 o 7 días por semana',
  very_high: 'Doble sesión o trabajo físico pesado',
};

export const GOAL_LABELS: Record<Goal, string> = {
  lose: 'Bajar de peso',
  maintain: 'Mantener mi peso',
  gain: 'Subir de peso',
};

export const SEX_OPTIONS = toOptions(SEX_LABELS);
export const ACTIVITY_OPTIONS = toOptions(ACTIVITY_LABELS);
export const GOAL_OPTIONS = toOptions(GOAL_LABELS);

/** Kilograms per week (spec 4.3), as the value of a radio button. */
export type GoalRate = '0' | '0.25' | '0.5' | '0.75';

const GOAL_RATES: Record<Goal, { suggested: GoalRate; all: GoalRate[] }> = {
  lose: { suggested: '0.5', all: ['0.25', '0.5', '0.75'] },
  maintain: { suggested: '0', all: ['0'] },
  gain: { suggested: '0.25', all: ['0.25', '0.5'] },
};

export function rateOptions(goal: Goal): Opcion[] {
  return GOAL_RATES[goal].all.map((rate) => ({ value: rate, label: `${rate} kg` }));
}

export function suggestedRate(goal: Goal): GoalRate {
  return GOAL_RATES[goal].suggested;
}

export const SUGGESTED_PROTEIN: Record<Goal, string> = { lose: '2', maintain: '1.6', gain: '1.8' };

export function goalSummary({ goal, goal_rate_kg_week: rate }: Profile): string {
  if (goal === 'maintain') {
    return GOAL_LABELS.maintain;
  }
  const verb = goal === 'lose' ? 'Bajar' : 'Subir';
  return `${verb} ${formatNumber(rate)} kg por semana`;
}

export function proteinSummary(gramsPerKg: number): string {
  return `${formatNumber(gramsPerKg)} g por kg de peso`;
}

type GoalInputs = { goal: Goal; goal_rate_kg_week: number; protein_g_per_kg: number };

export function explainKcal(preview: TargetsPreview, inputs: GoalInputs): string {
  const spending = `Gastas unas ${formatKcal(preview.tdee)} al día`;
  if (preview.floor_applied) {
    return `${spending}. No te conviene comer menos de ${formatKcal(preview.kcal)}, así que tu meta no baja de ahí.`;
  }
  if (inputs.goal === 'maintain') {
    return `${spending}; con eso mantienes tu peso.`;
  }
  const isLosing = inputs.goal === 'lose';
  const change = Math.abs(preview.adjustment);
  const action = `${isLosing ? 'restamos' : 'sumamos'} ${formatKcalNumber(change)}`;
  // Two decimals of tolerance: the API rounds the adjustment.
  const isCapped = change < inputs.goal_rate_kg_week * KCAL_PER_WEEKLY_KG - 0.01;
  return isCapped
    ? `${spending}; ${action}, el máximo recomendable para ti.`
    : `${spending}; ${action} para ${isLosing ? 'bajar' : 'subir'} ${formatNumber(inputs.goal_rate_kg_week)} kg por semana.`;
}

export function explainMacros(preview: TargetsPreview, inputs: GoalInputs) {
  const fatShare = (preview.fat_g * KCAL_PER_FAT_GRAM * 100) / preview.kcal;
  return {
    protein_g: `${formatNumber(inputs.protein_g_per_kg)} g por cada kg de tu peso.`,
    carbs_g: 'Lo que queda de tus kcal después de la proteína y la grasa.',
    fat_g: `El ${formatPercent(fatShare)} de tus kcal.`,
    fiber_g: 'Una referencia: 14 g por cada 1,000 kcal.',
  };
}

export const INCONSISTENT_TARGETS =
  'La proteína y la grasa ya cubren todas tus kcal y no quedan carbohidratos. Baja la proteína por kg o elige un ritmo más lento.';

export const FLOOR_APPLIED =
  'Ya es lo mínimo que te conviene comer, así que puede que bajes más lento que el ritmo que elegiste.';

export function macrosSumSummary(macrosKcal: number, targetKcal: number): string {
  const sum = `Tus macros suman ${formatKcal(macrosKcal)}`;
  const difference = macrosKcal - targetKcal;
  if (difference === 0) {
    return `${sum}, igual que tu meta.`;
  }
  return `${sum}: ${formatKcalNumber(Math.abs(difference))} ${difference > 0 ? 'más' : 'menos'} que tu meta.`;
}
