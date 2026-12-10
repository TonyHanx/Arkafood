const LOCALE = 'es-PE';

// Intl rounds halves away from zero on the number's shortest decimal form (1.15 → 1.2),
// which matches the API's ROUND_HALF_UP for these non-negative values.
const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const oneDecimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

/** 1042.31 → "1,042" */
export function formatKcalNumber(kcal: number): string {
  return integerFormat.format(kcal);
}

/** 1042.31 → "1,042 kcal" */
export function formatKcal(kcal: number): string {
  return `${formatKcalNumber(kcal)} kcal`;
}

/** 46.4 → "46.4 g"; 46 → "46 g" */
export function formatGrams(grams: number): string {
  return `${oneDecimalFormat.format(grams)} g`;
}

/** 75 → "75 %" */
export function formatPercent(percent: number): string {
  return `${integerFormat.format(percent)} %`;
}
