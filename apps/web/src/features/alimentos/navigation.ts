const SEARCH_PATH = '/agregar';

/** Router state a food link carries, so its detail can go back to the same search. */
export type FoodLinkState = { backTo: string };

export function foodLinkState(search: string): FoodLinkState {
  return { backTo: `${SEARCH_PATH}${search}` };
}

/** The search a food was opened from, which may say for which day and meal it was. */
export function searchParamsOf(backTo: string): URLSearchParams {
  return new URLSearchParams(backTo.slice(SEARCH_PATH.length));
}

export function backToSearch(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'backTo' in state &&
    typeof state.backTo === 'string' &&
    (state.backTo === SEARCH_PATH || state.backTo.startsWith(`${SEARCH_PATH}?`))
  ) {
    return state.backTo;
  }
  return SEARCH_PATH;
}
