import { addDays, formatDayTitle, formatShortDay } from '../../lib/dates';
import { formatAverageWeight, formatKcal, formatWeight } from '../../lib/format';
import type { StatsSummary, WeightPoint } from './api';

export const WEIGHT_TITLE = 'Tu peso';
export const LOG_WEIGHT_TODAY = 'Registrar peso de hoy';
export const CORRECT_WEIGHT_TODAY = 'Corregir peso de hoy';
export const SAVING = 'Guardando…';
export const LOG_WEIGHT = 'Registrar peso';
export const SAVE_CHANGES = 'Guardar cambios';
export const DELETE_WEIGHT = 'Eliminar peso';
export const WEIGHT_LOGGED = 'Peso registrado';
export const WEIGHT_CORRECTED = 'Peso corregido';
export const WEIGHT_NOT_SAVED = 'No se guardó tu peso.';
export const WEIGHT_DELETED = 'Peso eliminado';
export const WEIGHT_NOT_DELETED = 'No se eliminó el peso.';
export const WEIGHT_RESTORED = 'Peso restaurado';
export const WEIGHT_NOT_RESTORED = 'No se restauró el peso.';
export const UNDO = 'Deshacer';
export const RETRY = 'Reintentar';
export const LAST_WEIGHTS = 'Últimos pesos';
export const SHOW_FEWER = 'Ver menos';
export const WEIGHT_PERIOD = 'Periodo del gráfico de peso';
export const DAILY_WEIGHT = 'Peso';
export const AVERAGE_WEIGHT = 'Promedio de 7 días';
export const NO_RECENT_WEIGHTS =
  'No registraste tu peso en los últimos 90 días. Con el de hoy empiezas a ver tu tendencia.';
export const TARGETS_USE_AVERAGE =
  'Tus metas usan este promedio, así el agua que ganas o pierdes en un día no las mueve.';
export const TARGETS_ARE_CUSTOM = 'Personalizaste tus metas, así que tu peso no las cambia.';

export const INTAKE_TITLE = 'Tu consumo';
export const INTAKE_PERIOD = 'Periodo de tu consumo';
export const KCAL_BY_DAY = 'Kcal por día';
export const PROTEIN_BY_DAY = 'Proteína por día';
export const AVERAGE_KCAL = 'Kcal al día';
export const AVERAGE_PROTEIN = 'Proteína al día';
export const NEAR_KCAL_TARGET = 'Cerca de tu meta de kcal';
export const REACHED_PROTEIN_TARGET = 'Con tu meta de proteína';
export const NEAR_MEANS = 'Cerca es hasta 10 % más o menos que tu meta.';
export const CONSUMED = 'Consumido';
export const TARGET = 'Meta';
export const NOTHING_LOGGED = 'Sin registros';
export const ADD_FOOD = 'Agregar un alimento';

export const SHOW_TABLE = 'Ver los datos en una tabla';
export const DATE = 'Fecha';
export const TODAY = 'Hoy';
export const YESTERDAY = 'Ayer';
export const LOADING_CHART = 'Cargando el gráfico…';
export const CHART_FAILED = 'No pudimos cargar el gráfico. Sus datos están en la tabla.';
export const RELOAD = 'Recargar la página';

export function periodLabel(days: number): string {
  return `${days} días`;
}

/** Not the same name as the section it is in. */
export function tableOf(title: string): string {
  return `Tabla: ${title}`;
}

/** "Hoy", "Ayer" or "Viernes 11 de diciembre" */
export function dayLabel(date: string, today: string): string {
  if (date === today) {
    return TODAY;
  }
  return date === addDays(today, -1) ? YESTERDAY : formatDayTitle(date);
}

/** "Hoy" or "11 dic" */
export function shortDayLabel(date: string, today: string): string {
  return date === today ? TODAY : formatShortDay(date);
}

function isRecent(date: string, today: string): boolean {
  return date >= addDays(today, -1);
}

/** "Peso de hoy" or "Peso del viernes 11 de diciembre" */
export function weightOf(date: string, today: string): string {
  return `Peso ${isRecent(date, today) ? 'de' : 'del'} ${dayLabel(date, today).toLowerCase()}`;
}

export function lastWeightText({ date, weight_kg }: WeightPoint, today: string): string {
  const day = dayLabel(date, today).toLowerCase();
  return `Último peso: ${formatWeight(weight_kg)}, ${isRecent(date, today) ? day : `el ${day}`}.`;
}

export function lastWeightHint({ weight_kg }: WeightPoint): string {
  return `Tu último peso fue ${formatWeight(weight_kg)}.`;
}

export function showAllWeights(count: number): string {
  return `Ver los ${count} de los últimos 90 días`;
}

export function noWeightsText(days: number): string {
  return `No hay pesos en los últimos ${days} días.`;
}

/** What the chart shows, in one sentence and without judging it. */
export function trendText(points: WeightPoint[], days: number): string {
  const [first] = points;
  const last = points.at(-1);
  if (!first || !last || first === last) {
    return 'Con otro peso empiezas a ver tu tendencia.';
  }
  const from = formatAverageWeight(first.average_kg);
  const to = formatAverageWeight(last.average_kg);
  const period = `en los últimos ${days} días`;
  return from === to
    ? `Tu promedio se mantuvo en ${to} ${period}.`
    : `Tu promedio pasó de ${from} a ${to} ${period}.`;
}

/** The API only sends the new target when it changed. */
export function withNewTarget(message: string, newTargetKcal: number | null): string {
  return newTargetKcal === null
    ? message
    : `${message}. Tu meta ahora es ${formatKcal(newTargetKcal)}.`;
}

export function loggedDaysText({ logged_days }: StatsSummary, days: number): string {
  return logged_days === 1
    ? `Promedio de 1 día con registros en los ${days} anteriores a hoy.`
    : `Promedio de ${logged_days} días con registros en los ${days} anteriores a hoy.`;
}

export function noAveragesText(days: number, hasEntriesToday: boolean): string {
  return hasEntriesToday
    ? 'Mañana verás aquí tu primer promedio: el día de hoy aún no termina.'
    : `Aún no hay registros en estos ${days} días. Registra lo que comes y aquí verás tus promedios.`;
}

export function daysOnTargetText(days: number, loggedDays: number): string {
  return `${days} de ${loggedDays} ${loggedDays === 1 ? 'día' : 'días'}`;
}

export function currentTargetLabel(target: string): string {
  return `${TARGET} (hoy ${target})`;
}
