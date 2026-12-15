import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiGet, apiSend } from '../../lib/api';
import type { components } from '../../lib/api-types';
import { addDays } from '../../lib/dates';
import { diaryKeys, weightKeys } from '../../lib/queryKeys';
import { useSessionMutation } from '../perfil/api';

type Schemas = components['schemas'];

export type WeightPoint = Schemas['WeightPoint'];
export type DayStats = Schemas['DayStats'];
export type StatsSummary = Schemas['StatsSummary'];
/** What the API says after saving or deleting a weight. */
export type WeightChange = Schemas['WeightDeleted'];
export type SummaryDays = Schemas['SummaryDays'];

export const WEIGHT_DAYS = 90;

/** The longest period at once: the shorter one is a part of it. */
export function useWeights(today: string) {
  return useQuery({
    queryKey: weightKeys.until(today),
    queryFn: ({ signal }) =>
      apiGet<WeightPoint[]>(
        '/weights',
        { from: addDays(today, 1 - WEIGHT_DAYS), to: today },
        signal,
      ),
  });
}

/** The same days as the summary, and today at the end. */
export function useDailyStats(days: SummaryDays, today: string) {
  return useQuery({
    queryKey: diaryKeys.stats('daily', days, today),
    queryFn: ({ signal }) =>
      apiGet<DayStats[]>('/stats/daily', { from: addDays(today, -days), to: today }, signal),
    placeholderData: keepPreviousData,
  });
}

export function useStatsSummary(days: SummaryDays, today: string) {
  return useQuery({
    queryKey: diaryKeys.stats('summary', days, today),
    queryFn: ({ signal }) => apiGet<StatsSummary>('/stats/summary', { days }, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSaveWeight() {
  return useSessionMutation(({ date, weight_kg }: { date: string; weight_kg: number }) =>
    apiSend<WeightChange>('PUT', `/weights/${date}`, { weight_kg }),
  );
}

export function useDeleteWeight() {
  return useSessionMutation((date: string) => apiSend<WeightChange>('DELETE', `/weights/${date}`));
}
