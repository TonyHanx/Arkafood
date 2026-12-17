import { z } from 'zod';

import { REQUIRED_MESSAGE } from './numberField';

/** A required text, without the spaces around it. */
export function textField(max: number) {
  return z.string().trim().min(1, REQUIRED_MESSAGE).max(max, `Usa como máximo ${max} caracteres.`);
}
