import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet } from '../../lib/api';
import { diaryKeys } from '../../lib/queryKeys';
import type { DiaryDay } from './dayEntries';

export function useDay(date: string) {
  return useQuery({
    queryKey: diaryKeys.day(date),
    queryFn: ({ signal }) => apiGet<DiaryDay>(`/diary/${date}`, {}, signal),
    // Keeps the previous day on screen while the next one loads, instead of a blank page.
    placeholderData: keepPreviousData,
  });
}

/** The day before the one on screen, to offer copying it. It shares the cache of `useDay`. */
export function usePreviousDay(date: string) {
  return useQuery({
    queryKey: diaryKeys.day(date),
    queryFn: ({ signal }) => apiGet<DiaryDay>(`/diary/${date}`, {}, signal),
  });
}

/** A change shown before the API confirms it, with the way to take back only that change. */
export type DiaryChange = {
  date: string;
  send: () => Promise<unknown>;
  apply: (day: DiaryDay) => DiaryDay;
  undo: (day: DiaryDay) => DiaryDay;
  onFailure: (error: Error) => void;
};

export function useDiaryChange() {
  const queryClient = useQueryClient();

  function updateDay(date: string, update: (day: DiaryDay) => DiaryDay) {
    queryClient.setQueryData<DiaryDay>(diaryKeys.day(date), (day) => day && update(day));
  }

  return useMutation({
    mutationKey: diaryKeys.all,
    // One request at a time, so an undo never reaches the API before what it undoes.
    scope: { id: 'diary' },
    mutationFn: (change: DiaryChange) => change.send(),
    onMutate: async ({ date, apply }) => {
      await queryClient.cancelQueries({ queryKey: diaryKeys.day(date) });
      updateDay(date, apply);
    },
    onError: (error, { date, undo, onFailure }) => {
      updateDay(date, undo);
      onFailure(error);
    },
    onSettled: () => {
      // The last change brings the official numbers; earlier ones would erase those on their way.
      if (queryClient.isMutating({ mutationKey: diaryKeys.all }) === 1) {
        void queryClient.invalidateQueries({ queryKey: diaryKeys.all });
      }
    },
  });
}
