/** Keys that several features share: what one of them saves, another may be showing. */
export const diaryKeys = {
  all: ['diary'] as const,
  day: (date: string) => ['diary', date] as const,
  /** They add up the diary, so every change in it makes them old too. */
  stats: (...parts: (string | number)[]) => ['diary', 'stats', ...parts] as const,
};

export const foodKeys = {
  all: ['foods'] as const,
  /** Outside `all`: saving a food never changes them. */
  categories: ['food-categories'] as const,
  search: (filters: object) => ['foods', 'search', filters] as const,
  ownList: (list: string) => ['foods', 'own', list] as const,
  detail: (id: string) => ['foods', 'detail', id] as const,
  /** Under the diary: every entry changes them, and so does saving a food. */
  recent: ['diary', 'recent-foods'] as const,
};

export const savedMealKeys = {
  /** Under foods: their totals use the current values, and editing or archiving a food changes them. */
  all: ['foods', 'saved-meals'] as const,
};

export const weightKeys = {
  all: ['weights'] as const,
  until: (today: string) => ['weights', today] as const,
};
