import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { ApiError, apiGet, apiSend } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { foodKeys } from '../../lib/queryKeys';

export type FoodCategory = components['schemas']['FoodCategoryResponse'];
export type FoodSummary = components['schemas']['FoodSummary'];
export type FoodDetail = components['schemas']['FoodDetail'];
export type FoodPage = components['schemas']['FoodPage'];
export type FoodInput = components['schemas']['FoodInput'];
export type RecentFood = components['schemas']['RecentFood'];
export type LastAmount = components['schemas']['LastAmount'];
export type ExtraServing = components['schemas']['ExtraServing'];
export type DataOrigin = FoodDetail['data_origin'];
export type ProteinGroup = FoodDetail['protein_group'];

export const SEARCH_PAGE_SIZE = 20;
/** The most a list of your own (favorites, created by you) shows. */
export const OWN_LIST_SIZE = 50;

export type FoodSearchFilters = {
  query: string;
  categoryId?: string;
  highProteinOnly: boolean;
};

/** Your favorites or the foods you created. */
export type OwnList = 'favorite' | 'mine';

/** A malformed id gets a 422 from the API; for the person it is the same missing page. */
export function isMissingFood(error: Error): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 422);
}

export function isOwnFood(food: Pick<FoodSummary, 'data_origin'>): boolean {
  return food.data_origin === 'usuario';
}

export function useFoodCategories() {
  return useQuery({
    queryKey: foodKeys.categories,
    queryFn: ({ signal }) => apiGet<FoodCategory[]>('/foods/categories', {}, signal),
    staleTime: Infinity,
  });
}

export function useFoodSearch(filters: FoodSearchFilters) {
  return useInfiniteQuery({
    queryKey: foodKeys.search(filters),
    queryFn: ({ pageParam, signal }) =>
      apiGet<FoodPage>(
        '/foods',
        {
          q: filters.query,
          category: filters.categoryId,
          high_protein: filters.highProteinOnly ? true : undefined,
          limit: SEARCH_PAGE_SIZE,
          offset: pageParam,
        },
        signal,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextOffset = lastPage.offset + lastPage.items.length;
      return nextOffset < lastPage.total ? nextOffset : undefined;
    },
    // Keeps the previous results on screen while the next search loads, instead of a blank list.
    placeholderData: keepPreviousData,
  });
}

export function useOwnList(list: OwnList) {
  return useQuery({
    queryKey: foodKeys.ownList(list),
    queryFn: ({ signal }) =>
      apiGet<FoodPage>('/foods', { [list]: true, limit: OWN_LIST_SIZE }, signal),
  });
}

export function useRecentFoods() {
  return useQuery({
    queryKey: foodKeys.recent,
    queryFn: ({ signal }) => apiGet<RecentFood[]>('/foods/recent', {}, signal),
  });
}

export function useFood(id: string) {
  return useQuery({
    queryKey: foodKeys.detail(id),
    queryFn: ({ signal }) => apiGet<FoodDetail>(`/foods/${encodeURIComponent(id)}`, {}, signal),
  });
}

/** Every list and detail of foods may show what changed, so all of them load again. */
function useRefreshFoods() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: foodKeys.all }),
      queryClient.invalidateQueries({ queryKey: foodKeys.recent }),
    ]);
}

export function useSaveFood(id?: string) {
  const refreshFoods = useRefreshFoods();
  return useMutation({
    mutationFn: (input: FoodInput) =>
      id
        ? apiSend<FoodDetail>('PUT', `/foods/${encodeURIComponent(id)}`, input)
        : apiSend<FoodDetail>('POST', '/foods', input),
    onSuccess: refreshFoods,
  });
}

// One favorite request at a time, so two quick taps reach the API in the same order.
let favoriteQueue: Promise<unknown> = Promise.resolve();

/**
 * Changes that may end after their screen is gone, like "Deshacer" in a notice: plain
 * promises, so whoever started them still hears how they ended.
 */
export function useFoodChanges() {
  const refreshFoods = useRefreshFoods();

  function send<T>(request: () => Promise<T>): Promise<T> {
    return request().finally(() => void refreshFoods());
  }

  function path(id: string, action = '') {
    return `/foods/${encodeURIComponent(id)}${action}`;
  }

  return {
    archive: (id: string) => send(() => apiSend('DELETE', path(id))),
    restore: (id: string) => send(() => apiSend<FoodDetail>('POST', path(id, '/restore'))),
    setFavorite: (id: string, isFavorite: boolean) => {
      const request = favoriteQueue
        .catch(() => undefined)
        .then(() => send(() => apiSend(isFavorite ? 'PUT' : 'DELETE', path(id, '/favorite'))));
      favoriteQueue = request;
      return request;
    },
  };
}
