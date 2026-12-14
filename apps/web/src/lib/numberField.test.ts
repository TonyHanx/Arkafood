import { describe, expect, it } from 'vitest';

import { numberField, parseNumber } from './numberField';

describe('parseNumber', () => {
  it.each([
    ['72.5', 72.5],
    ['72,5', 72.5],
    [' 175 ', 175],
    ['3,280', 3280],
    ['72.', 72],
  ])('reads %j as %d', (text, value) => {
    expect(parseNumber(text)).toBe(value);
  });

  it.each(['', 'abc', '1.2.3', '-5', '1e3', '72 kg'])('does not read %j', (text) => {
    expect(parseNumber(text)).toBeNaN();
  });
});

describe('numberField', () => {
  const weight = numberField({ min: 25, max: 350, decimals: 2, unit: 'kg' });
  const kcal = numberField({ min: 1000, max: 6000, decimals: 0, unit: 'kcal' });

  function messageOf(field: typeof weight, text: string) {
    return field.safeParse(text).error?.issues[0]?.message;
  }

  it('turns the text into a number', () => {
    expect(weight.parse('72,25')).toBe(72.25);
    expect(kcal.parse('3,280')).toBe(3280);
  });

  it('includes its limits', () => {
    expect(weight.parse('25')).toBe(25);
    expect(weight.parse('350')).toBe(350);
  });

  it('explains what is wrong', () => {
    expect(messageOf(weight, ' ')).toBe('Este campo es obligatorio.');
    expect(messageOf(weight, 'setenta')).toBe('Escribe solo números.');
    expect(messageOf(weight, '24.99')).toBe('Debe estar entre 25 y 350 kg.');
    expect(messageOf(weight, '72.125')).toBe('Usa como máximo 2 decimales.');
    expect(messageOf(kcal, '6001')).toBe('Debe estar entre 1,000 y 6,000 kcal.');
    expect(messageOf(kcal, '3000.5')).toBe('Escribe un número entero.');
  });
});
