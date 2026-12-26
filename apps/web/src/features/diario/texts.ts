import {
  formatGrams,
  formatKcal,
  formatKcalNumber,
  formatNumber,
  formatPercent,
  towardGoal,
} from '../../lib/format';
import type { DialState } from '../../components/dial';
import type { DayProtein, DiaryDay } from './dayEntries';
import { isFeminineMeal, type Meal, mealName, mealWithArticle } from './meals';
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
export const DAY_COPIED = 'Día copiado';
export const DAY_NOT_COPIED = 'No se copió el día.';
export const COPY_UNDONE = 'Copia deshecha';
export const COPY_NOT_UNDONE = 'No se deshizo la copia.';
export const SAVE_MEAL = 'Guardar esta comida';
export const SAVE_MEAL_TITLE = 'Guardar comida';
export const SAVE_MEAL_LEAD =
  'La encontrarás en Agregar, en Comidas guardadas, para registrarla otra vez en un toque.';
export const MEAL_NAME = 'Nombre';
export const SAVE_MEAL_SUBMIT = 'Guardar comida';
export const SAVING = 'Guardando…';
export const MEAL_SAVED = 'Comida guardada';
export const SAVED_MEALS = 'Comidas guardadas';
export const UNAVAILABLE = 'Ya no está disponible';
export const NOTHING_AVAILABLE = 'Ninguno de sus alimentos sigue disponible.';
export const ADDING = 'Agregando…';
export const RENAME = 'Cambiar nombre';
export const SAVE_NAME = 'Guardar nombre';
export const CANCEL = 'Cancelar';
export const DELETE_SAVED_MEAL = 'Eliminar comida';
export const SAVED_MEAL_DELETED = 'Comida eliminada';
export const SAVED_MEAL_NOT_DELETED = 'No se eliminó la comida.';
export const SAVED_MEAL_RESTORED = 'Comida restaurada';
export const SAVED_MEAL_NOT_RESTORED = 'No se restauró la comida.';
export const MEAL_TOTAL = 'Total';
export const KCAL_LEFT = 'kcal restantes';
export const KCAL_OVER = 'kcal de más';
export const KCAL_EATEN = 'Llevas';
export const GOAL_MET = 'Cumplida';
export const MACRO_NAMES = { protein: 'Proteína', carbs: 'Carbohidratos', fat: 'Grasa' } as const;

function lowerCaseName(meal: Meal): string {
  return mealName(meal).toLowerCase();
}

export function addToMeal(meal: Meal): string {
  return `Agregar a ${lowerCaseName(meal)}`;
}

export function addedToMeal(meal: Meal): string {
  return `Agregado a ${lowerCaseName(meal)}`;
}

/** "Repetir el desayuno de ayer (274 kcal)". */
export function repeatMeal(meal: Meal, kcal: number, isYesterday: boolean): string {
  const when = isYesterday ? 'de ayer' : 'del día anterior';
  return `Repetir ${mealWithArticle(meal)} ${when} (${formatKcal(kcal)})`;
}

export function copyDay(kcal: number, isYesterday: boolean): string {
  const when = isYesterday ? 'de ayer' : 'anterior';
  return `Copiar todo el día ${when} (${formatKcal(kcal)})`;
}

export function mealCopied(meal: Meal): string {
  return `${mealName(meal)} ${isFeminineMeal(meal) ? 'copiada' : 'copiado'}`;
}

export function mealNotCopied(meal: Meal): string {
  return `No se copió ${mealWithArticle(meal)}.`;
}

/** "Pan francés, Huevo frito y Palta". */
export function foodList(names: string[]): string {
  return new Intl.ListFormat('es', { type: 'conjunction' }).format(names);
}

/** What could not be added because the food was archived. */
export function skippedFoods(names: string[]): string {
  return names.length === 1
    ? `${foodList(names)} ya no está disponible y no se agregó.`
    : `${foodList(names)} ya no están disponibles y no se agregaron.`;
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
export function entryQuantity({
  servings,
  quantity_g,
}: Pick<DiaryEntry, 'servings' | 'quantity_g'>): string {
  if (servings === null) {
    return `(${formatGrams(quantity_g)})`;
  }
  return servings === 1 ? '' : `× ${formatNumber(servings)}`;
}

export function macrosText({
  protein_g,
  carbs_g,
  fat_g,
}: Pick<NutrientValues, 'protein_g' | 'carbs_g' | 'fat_g'>): string {
  return (
    `${formatGrams(protein_g)} de proteína, ${formatGrams(carbs_g)} de carbohidratos ` +
    `y ${formatGrams(fat_g)} de grasa`
  );
}

/** Whole kcal eaten and left, as the summary shows them: they always add up to the target. */
export function kcalOnScreen(eatenKcal: number, targetKcal: number) {
  const eaten = Math.round(towardGoal(eatenKcal, targetKcal));
  return { eaten, left: targetKcal - eaten };
}

/** What a macro dial says under its name, from the whole grams on screen. */
export function macroGoalLine(grams: number, goalGrams: number, state: DialState): string {
  if (state === 'achieved') {
    return GOAL_MET;
  }
  return state === 'over'
    ? `+${formatNumber(grams - goalGrams)} g`
    : `de ${formatNumber(goalGrams)} g`;
}

/** ": 59 de 135 g", and what the dial shows past the goal. */
export function spokenMacro(grams: number, goalGrams: number, state: DialState): string {
  const reading = `: ${formatNumber(grams)} de ${formatNumber(goalGrams)} g`;
  if (state === 'achieved') {
    return `${reading}, meta cumplida`;
  }
  return state === 'over' ? `${reading}, ${formatNumber(grams - goalGrams)} g de más` : reading;
}

/** The whole summary in one sentence, for screen readers. */
export function spokenSummary({ totals, targets }: DiaryDay): string {
  if (!targets) {
    return `Llevas ${formatKcal(totals.kcal)}.`;
  }
  const { eaten, left } = kcalOnScreen(totals.kcal, targets.kcal);
  return (
    `${left < 0 ? 'Te pasaste por' : 'Te quedan'} ${formatKcal(Math.abs(left))}. ` +
    `Llevas ${formatKcalNumber(eaten)} de ${formatKcal(targets.kcal)}.`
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
