import { type QueryClient, queryOptions, useQuery } from '@tanstack/react-query';

import { apiGet, isUnauthorized } from './api';
import type { components } from './api-types';

export type Me = components['schemas']['MeResponse'];

/** "expired" is a session that ended by itself, so the login screen can explain it. */
export type Session = { status: 'active'; me: Me } | { status: 'none' } | { status: 'expired' };

const SESSION_KEY = ['session'] as const;

function cachedSession(queryClient: QueryClient): Session | undefined {
  return queryClient.getQueryData<Session>(SESSION_KEY);
}

// The cookie is httpOnly, so the only way to know whether there is a session is to ask the API.
export const sessionQuery = queryOptions({
  queryKey: SESSION_KEY,
  queryFn: async ({ signal, client }): Promise<Session> => {
    try {
      return { status: 'active', me: await apiGet<Me>('/auth/me', {}, signal) };
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }
      const previous = cachedSession(client)?.status ?? 'none';
      return { status: previous === 'none' ? 'none' : 'expired' };
    }
  },
});

export function useSession() {
  return useQuery(sessionQuery);
}

/** The signed-in user. Only for screens behind RutaConAcceso, which guarantees the session. */
export function useMe(): Me {
  const { data } = useSession();
  if (data?.status !== 'active') {
    throw new Error('useMe needs an active session');
  }
  return data.me;
}

/** Asks the API again after a change, and fails if it cannot be reached. */
export function refreshSession(queryClient: QueryClient): Promise<Session> {
  return queryClient.fetchQuery({ ...sessionQuery, staleTime: 0 });
}

/** Also drops everything else in the cache: it may belong to the user who just left. */
export function endSession(queryClient: QueryClient, status: 'none' | 'expired') {
  queryClient.setQueryData<Session>(SESSION_KEY, { status });
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] });
}

/** A 401 only means an expired session if there was one: a failed login is a 401 too. */
export function handleUnauthorized(queryClient: QueryClient, error: unknown) {
  if (isUnauthorized(error) && cachedSession(queryClient)?.status === 'active') {
    endSession(queryClient, 'expired');
  }
}
