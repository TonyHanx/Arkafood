import { formatGrams, formatKcalNumber } from '../../lib/format';
import type { NutrientValues } from './quantity';
import { MACRO_NAMES, macrosText } from './texts';

const MACROS = [
  ['protein_g', MACRO_NAMES.protein],
  ['carbs_g', MACRO_NAMES.carbs],
  ['fat_g', MACRO_NAMES.fat],
] as const;

type Props = {
  nutrients: Pick<NutrientValues, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'> | undefined;
  /** Before the kcal, as "Total". */
  label?: string;
};

/** The kcal in scoreboard figures and the three macros; the macros are read in one sentence. */
export function PanelNutrientes({ nutrients, label }: Props) {
  return (
    <output className="mt-4 block rounded-2xl bg-bg px-4 py-3">
      <span className="flex items-baseline justify-between gap-3">
        {label && <span className="font-semibold">{label}</span>}
        <span className="flex items-baseline gap-1.5">
          <span className="scoreboard text-2xl leading-none">
            {nutrients ? formatKcalNumber(nutrients.kcal) : '—'}
          </span>{' '}
          <span className="font-semibold">kcal</span>
        </span>
      </span>
      <span className="sr-only">{nutrients && macrosText(nutrients)}</span>
      <span aria-hidden="true" className="mt-2.5 grid grid-cols-3 gap-2 border-t border-line pt-2">
        {MACROS.map(([key, name]) => (
          <span key={key}>
            <span className="block font-semibold">
              {nutrients ? formatGrams(nutrients[key]) : '—'}
            </span>
            <span className="block text-xs text-ink-soft">{name}</span>
          </span>
        ))}
      </span>
    </output>
  );
}
