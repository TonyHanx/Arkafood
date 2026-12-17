import type { FoodSummary } from './api';

const SEARCH_PATH = '/agregar';
const NEW_FOOD_PATH = '/alimentos/nuevo';
export const NAME_PARAM = 'nombre';

/** Router state a food link carries, so its detail can go back to the same search. */
export type FoodLinkState = { backTo: string };

export function foodLinkState(search: string): FoodLinkState {
  return { backTo: `${SEARCH_PATH}${search}` };
}

/** The search a food was opened from, which may say for which day and meal it was. */
export function searchParamsOf(backTo: string): URLSearchParams {
  return new URLSearchParams(backTo.slice(SEARCH_PATH.length));
}

function isObject(state: unknown): state is Record<string, unknown> {
  return typeof state === 'object' && state !== null;
}

export function backToSearch(state: unknown): string {
  if (
    isObject(state) &&
    typeof state.backTo === 'string' &&
    (state.backTo === SEARCH_PATH || state.backTo.startsWith(`${SEARCH_PATH}?`))
  ) {
    return state.backTo;
  }
  return SEARCH_PATH;
}

export function newFoodPath(name = ''): string {
  const search = new URLSearchParams(name ? { [NAME_PARAM]: name } : {}).toString();
  return search ? `${NEW_FOOD_PATH}?${search}` : NEW_FOOD_PATH;
}

export function foodPath(id: string): string {
  return `/alimentos/${encodeURIComponent(id)}`;
}

export function editFoodPath(id: string): string {
  return `${foodPath(id)}/editar`;
}

/** Back in the search after creating a food: its quantity sheet opens right away. */
export function newFoodState(food: FoodSummary): { foodToAdd: FoodSummary } {
  return { foodToAdd: food };
}

export function foodToAdd(state: unknown): FoodSummary | undefined {
  if (isObject(state) && isObject(state.foodToAdd) && typeof state.foodToAdd.id === 'string') {
    return state.foodToAdd as FoodSummary;
  }
  return undefined;
}

/** The edit form was opened from the detail, so leaving it is one step back in history. */
export function editLinkState(backTo: string): FoodLinkState & { fromDetail: true } {
  return { backTo, fromDetail: true };
}

export function cameFromDetail(state: unknown): boolean {
  return isObject(state) && state.fromDetail === true;
}
