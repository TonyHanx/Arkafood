import { describe, expect, it } from 'vitest';

import { ageOn, formatLongDate, todayInLima } from './dates';

describe('todayInLima', () => {
  it('changes at midnight in Lima, not in UTC', () => {
    expect(todayInLima(new Date('2026-09-25T04:59:00Z'))).toBe('2026-09-24');
    expect(todayInLima(new Date('2026-09-25T05:00:00Z'))).toBe('2026-09-25');
  });
});

describe('ageOn', () => {
  it.each([
    ['2005-03-10', '2026-09-24', 21],
    ['2005-09-24', '2026-09-24', 21],
    ['2005-09-25', '2026-09-24', 20],
    ['2004-02-29', '2026-02-28', 21],
    ['2004-02-29', '2026-03-01', 22],
  ])('born on %s, on %s is %i', (birthDate, today, age) => {
    expect(ageOn(birthDate, today)).toBe(age);
  });
});

describe('formatLongDate', () => {
  it('writes the date in Peruvian Spanish without shifting the day', () => {
    expect(formatLongDate('2005-03-10')).toBe('10 de marzo de 2005');
    expect(formatLongDate('1996-09-01')).toBe('1 de setiembre de 1996');
  });
});
