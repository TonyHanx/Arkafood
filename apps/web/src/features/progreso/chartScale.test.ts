import { describe, expect, it } from 'vitest';

import { labeledPositions, weightTicks } from './chartScale';

describe('weightTicks', () => {
  it.each([
    ['small changes', [74.6, 75.3], [74.5, 75, 75.5]],
    ['a month', [73.8, 75.5], [73, 74, 75, 76]],
    ['a long diet', [70, 92], [60, 70, 80, 90, 100]],
    ['the widest range of the API', [25, 350], [0, 100, 200, 300, 400]],
  ])('uses round marks for %s', (_, weights, ticks) => {
    expect(weightTicks(weights)).toEqual(ticks);
  });

  it('leaves room around a single weight', () => {
    expect(weightTicks([75])).toEqual([74.5, 75, 75.5]);
  });

  it('never leaves a weight on the edge', () => {
    for (let min = 60; min < 62; min += 0.1) {
      for (let range = 0; range < 12; range += 0.7) {
        const ticks = weightTicks([min, min + range]);

        expect(ticks[0]).toBeLessThan(min);
        expect(ticks.at(-1)).toBeGreaterThan(min + range);
        expect(ticks.length).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe('labeledPositions', () => {
  it('names every day of a week and today', () => {
    expect(labeledPositions(8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it.each([
    [30, [0, 10, 19, 29]],
    [31, [0, 10, 20, 30]],
    [90, [0, 30, 59, 89]],
  ])('names four of %i days, with the first and the last', (length, positions) => {
    expect(labeledPositions(length)).toEqual(positions);
  });
});
