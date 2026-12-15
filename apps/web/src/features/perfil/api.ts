import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiSend } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { diaryKeys, weightKeys } from '../../lib/queryKeys';
import { refreshSession } from '../../lib/session';

type Schemas = components['schemas'];

export type Profile = Schemas['ProfileResponse'];
export type ProfileUpdate = Schemas['ProfileUpdate'];
export type Targets = Schemas['TargetsResponse'];
export type TargetsPreview = Schemas['TargetsPreview'];
export type CustomTargets = Schemas['CustomTargetsRequest'];
export type Sex = Profile['sex'];
export type ActivityLevel = Profile['activity_level'];
export type Goal = Profile['goal'];

/** A query and not a mutation: it saves nothing, and equal inputs give equal targets. */
export function useTargetsPreview(inputs: Schemas['TargetsPreviewRequest']) {
  return useQuery({
    queryKey: ['targets', 'preview', inputs],
    queryFn: ({ signal }) => apiSend<TargetsPreview>('POST', '/targets/preview', inputs, signal),
  });
}

/**
 * The profile and the current targets live in the session, so every change refreshes it.
 * The diary shows the targets too, and its saved days would keep the old ones. The profile
 * can also bring the weight of the day.
 */
export function useSessionMutation<Body, Result = unknown>(
  mutationFn: (body: Body) => Promise<Result>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: diaryKeys.all });
      void queryClient.invalidateQueries({ queryKey: weightKeys.all });
      return refreshSession(queryClient);
    },
  });
}

export function useSaveProfile() {
  return useSessionMutation((profile: ProfileUpdate) => apiSend('PUT', '/profile', profile));
}

export function useSaveTargets() {
  return useSessionMutation((targets: CustomTargets) =>
    apiSend('PUT', '/targets/current', targets),
  );
}

export function useResetTargets() {
  return useSessionMutation<void>(() => apiSend('POST', '/targets/reset'));
}
