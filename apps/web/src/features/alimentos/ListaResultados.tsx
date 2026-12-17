import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { secondaryButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { EstadoVacio } from '../../components/EstadoVacio';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import type { FoodPage, FoodSummary } from './api';
import { ResultadoAlimento } from './ResultadoAlimento';
import {
  CLEAR_FILTERS,
  NO_MATCHES_FOR_FILTERS,
  RESULTS_LABEL,
  SEARCHING,
  SHOW_MORE,
  noResultsMessage,
  resultsSummary,
} from './texts';

const SKELETON_DELAY_MS = 300;

type Props = {
  search: UseInfiniteQueryResult<InfiniteData<FoodPage>>;
  query: string;
  hasFilters: boolean;
  onClearFilters: () => void;
  onSelectFood: (food: FoodSummary) => void;
  /** Offered when nothing matches the text: the food may not exist yet. */
  createAction: ReactNode;
};

export function ListaResultados({
  search,
  query,
  hasFilters,
  onClearFilters,
  onSelectFood,
  createAction,
}: Props) {
  const isLoading = search.isPending || search.isPlaceholderData;
  const showSkeleton = useDelayedFlag(search.isPending, SKELETON_DELAY_MS);
  const pages = search.data?.pages ?? [];
  const foods = pages.flatMap((page) => page.items);
  const total = pages[0]?.total ?? 0;

  return (
    <section className="mt-6">
      <p aria-live="polite" className="min-h-6 text-sm text-ink-soft">
        {isLoading ? SEARCHING : search.isSuccess && resultsSummary(total, query)}
      </p>
      {search.isError ? (
        <EstadoError
          message={search.error.message}
          onRetry={() => void search.refetch()}
          isRetrying={search.isFetching}
        />
      ) : search.isPending ? (
        showSkeleton && <EsqueletoResultados />
      ) : foods.length === 0 ? (
        <EstadoVacio
          message={query ? noResultsMessage(query) : NO_MATCHES_FOR_FILTERS}
          action={
            (query || hasFilters) && (
              <div className="flex flex-wrap gap-3">
                {query && createAction}
                {hasFilters && (
                  <button type="button" className={secondaryButton} onClick={onClearFilters}>
                    {CLEAR_FILTERS}
                  </button>
                )}
              </div>
            )
          }
        />
      ) : (
        <>
          <ul
            aria-label={RESULTS_LABEL}
            aria-busy={search.isPlaceholderData}
            className={`mt-2 border-t border-line ${search.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {foods.map((food) => (
              <ResultadoAlimento key={food.id} food={food} onSelect={() => onSelectFood(food)} />
            ))}
          </ul>
          {search.hasNextPage && (
            <button
              type="button"
              className={`${secondaryButton} mt-6`}
              onClick={() => void search.fetchNextPage()}
              disabled={search.isFetchingNextPage}
            >
              {SHOW_MORE}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function EsqueletoResultados() {
  return (
    <ul aria-hidden="true" className="mt-2 border-t border-line">
      {Array.from({ length: 5 }, (_, index) => (
        <li key={index} className="border-b border-line py-4">
          <div className="h-4 w-2/3 animate-pulse rounded bg-line" />
          <div className="mt-2.5 h-3 w-full animate-pulse rounded bg-line" />
        </li>
      ))}
    </ul>
  );
}
