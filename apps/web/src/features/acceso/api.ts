import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiSend } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { endSession, refreshSession } from '../../lib/session';

type LoginRequest = components['schemas']['LoginRequest'];
type RegisterRequest = components['schemas']['RegisterRequest'];

/** The API sets the session cookie; the refreshed session then opens the right screen. */
function useStartSession<Credentials>(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: Credentials) => apiSend('POST', path, credentials),
    onSuccess: () => refreshSession(queryClient),
  });
}

export function useLogin() {
  return useStartSession<LoginRequest>('/auth/login');
}

export function useRegister() {
  return useStartSession<RegisterRequest>('/auth/register');
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('POST', '/auth/logout'),
    onSuccess: () => endSession(queryClient, 'none'),
  });
}
