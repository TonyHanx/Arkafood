import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiSend } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { diaryKeys, savedMealKeys } from '../../lib/queryKeys';
import type { Meal } from './meals';

export type SavedMeal = components['schemas']['SavedMealResponse'];
export type SavedMealItem = SavedMeal['items'][number];
export type SavedMealLogResult = components['schemas']['SavedMealLogResult'];

export function useSavedMeals() {
  return useQuery({
    queryKey: savedMealKeys.all,
    queryFn: ({ signal }) => apiGet<SavedMeal[]>('/saved-meals', {}, signal),
  });
}

export function isLoggable(meal: SavedMeal): boolean {
  return meal.items.some(({ available }) => available);
}

type NewSavedMeal = { name: string; date: string; meal: Meal };

export function useSaveMeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewSavedMeal) => apiSend<SavedMeal>('POST', '/saved-meals', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: savedMealKeys.all }),
  });
}

export function useRenameSavedMeal(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => apiSend<SavedMeal>('PATCH', `/saved-meals/${id}`, { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: savedMealKeys.all }),
  });
}

export function useLogSavedMeal(id: string, date: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (meal: Meal) =>
      apiSend<SavedMealLogResult>('POST', `/saved-meals/${id}/log`, { date, meal }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: diaryKeys.all }),
  });
}

/**
 * Deleting and restoring, as plain promises: the sheet that deletes closes at once, and
 * "Deshacer" arrives later from the notice.
 */
export function useSavedMealChanges() {
  const queryClient = useQueryClient();

  async function settle<T>(request: Promise<T>): Promise<T> {
    try {
      return await request;
    } finally {
      void queryClient.invalidateQueries({ queryKey: savedMealKeys.all });
    }
  }

  return {
    remove: (id: string) => settle(apiSend('DELETE', `/saved-meals/${id}`)),
    restore: (id: string) => settle(apiSend<SavedMeal>('POST', `/saved-meals/${id}/restore`)),
  };
}
