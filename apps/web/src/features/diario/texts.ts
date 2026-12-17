import {
  formatGrams,
  formatKcal,
  formatKcalNumber,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import type { DayProtein, DiaryDay } from './dayEntries';
import { type Meal, mealName } from './meals';
import type { DiaryEntry, NutrientValues } from './quantity';

export const PREVIOUS_DAY = 'Día anterior';
export const NEXT_DAY = 'Día siguiente';
export const CHOOSE_DAY = 'Elegir otro día';
export const GO_TO_TODAY = 'Ir a hoy';
export const GO_TO_DAY = 'Ver el día';
export const DAY_SUMMARY = 'Resumen del día';
export const QUANTITY = 'Cantidad';
export const SERVINGS = 'Porciones';
export const SERVING = 'Porción';
export const GRAMS = 'Gramos';
export const LESS = 'Media porción menos';
export const MORE = 'Media porción más';
export const SHORTCUTS = 'Porciones frecuentes';
export const MEAL = 'Tiempo de comida';
export const VIEW_DETAIL = 'Ver detalle';
export const SAVE_CHANGES = 'Guardar cambios';
export const CHANGES_SAVED = 'Cambios guardados';
export const CHANGES_NOT_SAVED = 'No se guardaron los cambios.';
export const DELETE_ENTRY = 'Eliminar registro';
export const ENTRY_DELETED = 'Registro eliminado';
export const ENTRY_NOT_DELETED = 'No se eliminó el registro.';
export const UNDO = 'Deshacer';
export const ENTRY_RESTORED = 'Registro restaurado';
export const ENTRY_NOT_RESTORED = 'No se restauró el registro.';
export const RETRY = 'Reintentar';
export const PROTEIN_TODAY = 'Tu proteína de hoy';
export const PROTEIN_OF_THE_DAY = 'Tu proteína del día';
export const TOP_PROTEIN_FOODS = 'Lo que más aportó';
export const PROTEIN_BY_MEAL = 'En cada comida';

function lowerCaseName(meal: Meal): string {
  return mealName(meal).toLowerCase();
}

export function addToMeal(meal: Meal): string {
  return `Agregar a ${lowerCaseName(meal)}`;
}

export function addedToMeal(meal: Meal): string {
  return `Agregado a ${lowerCaseName(meal)}`;
}

export function notAdded(foodName: string): string {
  return `No se agregó ${foodName}.`;
}

export function emptyMeal(meal: Meal): string {
  return `Aún no registras tu ${lowerCaseName(meal)}.`;
}

export function servingSize(servingLabel: string, servingG: number): string {
  return `${servingLabel} (${formatGrams(servingG)})`;
}

/** What follows the food name: "× 2" for servings, "(45 g)" for grams, nothing for one serving. */
export function entryQuantity({ servings, quantity_g }: DiaryEntry): string {
  if (servings === null) {
    return `(${formatGrams(quantity_g)})`;
  }
  return servings === 1 ? '' : `× ${formatNumber(servings)}`;
}

export function macrosText({ protein_g, carbs_g, fat_g }: NutrientValues): string {
  return (
    `${formatGrams(protein_g)} de proteína, ${formatGrams(carbs_g)} de carbohidratos ` +
    `y ${formatGrams(fat_g)} de grasa`
  );
}

export function headlineLabel(remainingKcal: number): string {
  return Math.round(remainingKcal) < 0 ? 'Te pasaste por' : 'Te quedan';
}

export function consumedOfTarget(consumedKcal: number, targetKcal: number): string {
  return `${formatKcalNumber(consumedKcal)} de ${formatKcal(targetKcal)}`;
}

/** The whole summary in one sentence, for screen readers. */
export function spokenSummary({ totals, targets, remaining }: DiaryDay): string {
  if (!targets || !remaining) {
    return `Llevas ${formatKcal(totals.kcal)}.`;
  }
  return (
    `${headlineLabel(remaining.kcal)} ${formatKcal(Math.abs(remaining.kcal))}. ` +
    `Llevas ${consumedOfTarget(totals.kcal, targets.kcal)}.`
  );
}

export function animalProteinText({ animal_pct, animal_g }: DayProtein): string {
  return `${formatPercent(animal_pct)} animal (${formatGrams(animal_g)})`;
}

export function plantProteinText({ animal_pct, plant_g }: DayProtein): string {
  return `${formatPercent(100 - animal_pct)} vegetal (${formatGrams(plant_g)})`;
}

/** A guide and not a target (spec 4.4), so it never says whether a meal was enough. */
export function mealProteinGuide(referenceG: number): string {
  return `La marca es una guía: unos ${formatGrams(Math.round(referenceG))} en desayuno, almuerzo y cena.`;
}
