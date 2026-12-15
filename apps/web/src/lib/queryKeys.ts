/** Keys that several features share: what one of them saves, another may be showing. */
export const diaryKeys = {
  all: ['diary'] as const,
  day: (date: string) => ['diary', date] as const,
  /** They add up the diary, so every change in it makes them old too. */
  stats: (...parts: (string | number)[]) => ['diary', 'stats', ...parts] as const,
};

export const weightKeys = {
  all: ['weights'] as const,
  until: (today: string) => ['weights', today] as const,
};
