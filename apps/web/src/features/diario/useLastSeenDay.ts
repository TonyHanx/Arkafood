import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import type { DiaryDay } from './dayEntries';

/**
 * The same day as it was the last time it was on screen, or undefined the first time. Foods
 * are added from another page, so this is how the diary shows what changed on the way back.
 * It lives in the query cache to disappear with the session. Needs one mount per day.
 */
export function useLastSeenDay(day: DiaryDay): DiaryDay | undefined {
  const queryClient = useQueryClient();
  const { date } = day;
  const [lastSeen] = useState(() => queryClient.getQueryData<DiaryDay>(['diary-last-seen', date]));

  useEffect(() => {
    queryClient.setQueryData(['diary-last-seen', date], day);
  }, [queryClient, date, day]);

  return lastSeen;
}
