import { isIsoDate } from '../../lib/dates';
import { type Meal, mealFromSlug, mealSlug } from './meals';

const PARAMS = { date: 'fecha', meal: 'comida' } as const;

/** Today goes without a date, so a page left open overnight follows the day. */
function dateParams(date: string, today: string): Record<string, string> {
  return date === today ? {} : { [PARAMS.date]: date };
}

function withQuery(path: string, params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString();
  return query ? `${path}?${query}` : path;
}

export function dayPath(date: string, today: string): string {
  return withQuery('/', dateParams(date, today));
}

export function addPath(meal: Meal, date: string, today: string): string {
  return withQuery('/agregar', { [PARAMS.meal]: mealSlug(meal), ...dateParams(date, today) });
}

/** The day in the URL. Missing, impossible and future dates all mean today. */
export function dayFromParams(params: URLSearchParams, today: string): string {
  const date = params.get(PARAMS.date) ?? '';
  return isIsoDate(date) && date <= today ? date : today;
}

export function mealFromParams(params: URLSearchParams): Meal | undefined {
  return mealFromSlug(params.get(PARAMS.meal));
}
