import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { apiGet } from '../../lib/api';
import type { components } from '../../lib/api-types';

export type FoodCategory = components['schemas']['FoodCategoryResponse'];
export type FoodSummary = components['schemas']['FoodSummary'];
export type FoodDetail = components['schemas']['FoodDetail'];
export type FoodPage = components['schemas']['FoodPage'];
export type DataOrigin = FoodDetail['data_origin'];
export type ProteinGroup = FoodDetail['protein_group'];

export const SEARCH_PAGE_SIZE = 20;

export type FoodSearchFilters = {
  query: string;
  categoryId?: string;
  highProteinOnly: boolean;
};

export const foodKeys = {
  categories: ['foods', 'categories'] as const,
  search: (filters: FoodSearchFilters) => ['foods', 'search', filters] as const,
  detail: (id: string) => ['foods', 'detail', id] as const,
};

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

export function useFood(id: string) {
  return useQuery({
    queryKey: foodKeys.detail(id),
    queryFn: ({ signal }) => apiGet<FoodDetail>(`/foods/${encodeURIComponent(id)}`, {}, signal),
  });
}
