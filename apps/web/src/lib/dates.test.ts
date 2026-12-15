import { describe, expect, it } from 'vitest';

import {
  addDays,
  ageOn,
  daysBetween,
  formatDay,
  formatDayTitle,
  formatLongDate,
  formatShortDay,
  formatWeekday,
  isIsoDate,
  timeInLima,
  todayInLima,
} from './dates';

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

describe('timeInLima', () => {
  it('uses 24 hours, with midnight as 00', () => {
    expect(timeInLima(new Date('2026-09-24T14:05:00Z'))).toBe('09:05');
    expect(timeInLima(new Date('2026-09-25T05:00:00Z'))).toBe('00:00');
  });
});

describe('isIsoDate', () => {
  it.each([
    ['2026-09-24', true],
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['24/09/2026', false],
    ['', false],
  ])('%j is %s', (text, expected) => {
    expect(isIsoDate(text)).toBe(expected);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-09-30', 1, '2026-10-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
  ])('%s plus %i is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});

describe('formatDayTitle', () => {
  it('writes the day without the comma of the default format', () => {
    expect(formatDayTitle('2026-09-24')).toBe('Jueves 24 de setiembre');
    expect(formatDay('2026-12-09')).toBe('miércoles 9 de diciembre');
  });
});

describe('daysBetween', () => {
  it.each([
    ['2026-09-24', '2026-09-24', 0],
    ['2026-09-24', '2026-10-01', 7],
    ['2028-02-28', '2028-03-01', 2],
    ['2026-09-24', '2026-09-23', -1],
  ])('from %s to %s is %i', (from, to, days) => {
    expect(daysBetween(from, to)).toBe(days);
  });
});

describe('the short dates of the charts', () => {
  it('writes the day and the month without a period', () => {
    expect(formatShortDay('2026-09-24')).toBe('24 set');
    expect(formatShortDay('2026-12-04')).toBe('4 dic');
  });

  it('writes the weekday without a period', () => {
    expect(formatWeekday('2026-09-24')).toBe('jue');
    expect(formatWeekday('2026-09-26')).toBe('sáb');
  });
});
