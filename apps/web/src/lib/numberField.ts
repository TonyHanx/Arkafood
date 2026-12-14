import { z } from 'zod';

export const REQUIRED_MESSAGE = 'Este campo es obligatorio.';
const NOT_A_NUMBER_MESSAGE = 'Escribe solo números.';

const THOUSANDS = /^\d{1,3}(,\d{3})+$/;
const DECIMAL = /^\d+(\.\d*)?$/;

/** Reads what people type: "72.5", "72,5" (some keyboards only offer the comma) or "3,280". */
export function parseNumber(text: string): number {
  const typed = text.trim();
  const plain = THOUSANDS.test(typed) ? typed.replaceAll(',', '') : typed.replace(',', '.');
  return DECIMAL.test(plain) ? Number(plain) : NaN;
}

function countDecimals(value: number): number {
  return String(value).split('.')[1]?.length ?? 0;
}

type Options = {
  min: number;
  max: number;
  decimals: 0 | 1 | 2;
  unit: string;
};

function decimalsMessage(decimals: Options['decimals']): string {
  if (decimals === 0) {
    return 'Escribe un número entero.';
  }
  return `Usa como máximo ${decimals} ${decimals === 1 ? 'decimal' : 'decimales'}.`;
}

/** A text input that holds a number; its limits mirror the ones in the API schemas. */
export function numberField({ min, max, decimals, unit }: Options) {
  return z.string().transform((text, context) => {
    const value = parseNumber(text);
    let message: string | undefined;
    if (!text.trim()) {
      message = REQUIRED_MESSAGE;
    } else if (Number.isNaN(value)) {
      message = NOT_A_NUMBER_MESSAGE;
    } else if (value < min || value > max) {
      const range = [min, max].map((limit) => limit.toLocaleString('es-PE'));
      message = `Debe estar entre ${range.join(' y ')} ${unit}.`;
    } else if (countDecimals(value) > decimals) {
      message = decimalsMessage(decimals);
    }
    if (message) {
      context.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return value;
  });
}
