const LOCALE = 'es-PE';

// Intl rounds halves away from zero on the number's shortest decimal form (1.15 → 1.2),
// which matches the API's ROUND_HALF_UP for these non-negative values.
const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const oneDecimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const twoDecimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });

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

/** 72.5 → "72.5 kg" */
export function formatWeight(kilograms: number): string {
  return `${twoDecimalFormat.format(kilograms)} kg`;
}

/** 75.07 → "75.1 kg". For averages: nobody weighs themselves with that precision. */
export function formatAverageWeight(kilograms: number): string {
  return `${oneDecimalFormat.format(kilograms)} kg`;
}

/** 175 → "175 cm" */
export function formatHeight(centimeters: number): string {
  return `${oneDecimalFormat.format(centimeters)} cm`;
}

/** 1.8 → "1.8" */
export function formatNumber(value: number): string {
  return twoDecimalFormat.format(value);
}

/** 75 → "75 %" */
export function formatPercent(percent: number): string {
  return `${integerFormat.format(percent)} %`;
}
