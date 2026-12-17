import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams, formatKcal } from '../../lib/format';
import type { FoodSummary, LastAmount } from './api';
import { MarcaAltaProteina } from './MarcaAltaProteina';
import { lastAmountText, proteinInServing } from './texts';

type Props = {
  food: FoodSummary;
  /** From Recientes: the row shows what was logged the last time instead of the serving. */
  lastAmount?: LastAmount;
  onSelect: () => void;
};

export function ResultadoAlimento({ food, lastAmount, onSelect }: Props) {
  const { per_serving: serving } = food;
  const [label, kcal] = lastAmount
    ? [
        lastAmountText(
          lastAmount.servings,
          lastAmount.serving_label,
          formatGrams(lastAmount.quantity_g),
        ),
        (food.per_100g.kcal * lastAmount.quantity_g) / 100,
      ]
    : [proteinInServing(formatGrams(serving.protein_g), food.serving_label), serving.kcal];

  return (
    <li className="border-b border-line">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onSelect}
        className="-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-3 text-left hover:bg-surface"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-ink">{food.name}</span>
          {food.high_protein && <MarcaAltaProteina />}
        </span>
        <LineaCarta
          className="mt-1 text-sm text-ink-soft"
          label={label}
          value={<span className="font-semibold text-ink">{formatKcal(kcal)}</span>}
        />
      </button>
    </li>
  );
}
