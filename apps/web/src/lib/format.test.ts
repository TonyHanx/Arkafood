import { describe, expect, it } from 'vitest';

import {
  formatAverageWeight,
  formatGrams,
  formatKcal,
  formatKcalNumber,
  formatNumber,
  formatPercent,
  formatWeight,
  towardGoal,
} from './format';

describe('formatKcal', () => {
  it('shows whole kcal with a thousands separator', () => {
    expect(formatKcal(1042.31)).toBe('1,042 kcal');
    expect(formatKcalNumber(174.3)).toBe('174');
  });

  it('rounds halves up like the API', () => {
    expect(formatKcal(152.5)).toBe('153 kcal');
    expect(formatKcal(0.5)).toBe('1 kcal');
  });
});

describe('formatGrams', () => {
  it('shows up to one decimal and no trailing zero', () => {
    expect(formatGrams(46.4)).toBe('46.4 g');
    expect(formatGrams(46)).toBe('46 g');
    expect(formatGrams(45.21)).toBe('45.2 g');
    expect(formatGrams(0.04)).toBe('0 g');
    expect(formatGrams(1234.56)).toBe('1,234.6 g');
  });

  it.each([
    [33.75, '33.8 g'],
    [0.15, '0.2 g'],
    [1.15, '1.2 g'],
    [8.05, '8.1 g'],
  ])('rounds the half in %d up, even when binary floats store it below', (grams, shown) => {
    expect(formatGrams(grams)).toBe(shown);
  });
});

describe('formatPercent', () => {
  it('leaves a space before the sign', () => {
    expect(formatPercent(75)).toBe('75 %');
  });
});

describe('the weights', () => {
  it('keeps what was logged and rounds the averages to one decimal', () => {
    expect(formatWeight(74.85)).toBe('74.85 kg');
    expect(formatAverageWeight(75.07)).toBe('75.1 kg');
    expect(formatAverageWeight(75.04)).toBe('75 kg');
  });
});

describe('towardGoal', () => {
  it('never lets a figure round up to a goal it has not reached', () => {
    expect(formatNumber(Math.round(towardGoal(134.6, 135)))).toBe('134');
    expect(towardGoal(134.5, 135)).toBe(134);
    expect(towardGoal(3279.6, 3280)).toBe(3279);
  });

  it('leaves alone a figure that rounds as usual or has reached its goal', () => {
    expect(towardGoal(134.4, 135)).toBe(134.4);
    expect(towardGoal(59.6, 135)).toBe(59.6);
    expect(towardGoal(135, 135)).toBe(135);
    expect(towardGoal(91.4, 91)).toBe(91.4);
  });
});
