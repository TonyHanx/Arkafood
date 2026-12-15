const STEPS_KG = [0.5, 1, 2, 5, 10, 20, 50, 100];
const MAX_GAPS = 4;
const ALL_LABELS_UP_TO = 8;

/**
 * Round marks around the weights, with room above and below. They do not start at zero
 * because the changes would not be seen.
 */
export function weightTicks(weights: number[]): number[] {
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  for (const step of STEPS_KG) {
    const first = Math.ceil(min / step) - 1;
    const last = Math.floor(max / step) + 1;
    if (last - first <= MAX_GAPS) {
      return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
    }
  }
  return [];
}

/** Positions with a date below: all of them in a week, four in longer periods. */
export function labeledPositions(length: number): number[] {
  if (length <= ALL_LABELS_UP_TO) {
    return Array.from({ length }, (_, index) => index);
  }
  return [0, 1, 2, 3].map((index) => Math.round((index * (length - 1)) / 3));
}
