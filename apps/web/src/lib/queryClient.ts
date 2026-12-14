import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { isClientError } from './api';
import { handleUnauthorized } from './session';

const MAX_RETRIES = 2;

function shouldRetry(failureCount: number, error: Error): boolean {
  return !isClientError(error) && failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  const onError = (error: Error): void => handleUnauthorized(queryClient, error);
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // By default a request without connection waits in silence, and is lost if the app closes.
      // This way it fails at once: the screen says so, and takes back what was not saved.
      mutations: { networkMode: 'always' },
      queries: {
        networkMode: 'always',
        refetchOnReconnect: true,
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: shouldRetry,
      },
    },
  });
  return queryClient;
}
