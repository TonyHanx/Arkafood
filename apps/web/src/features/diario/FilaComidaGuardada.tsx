import { LineaCarta } from '../../components/LineaCarta';
import { formatKcal } from '../../lib/format';
import type { SavedMeal } from './savedMeals';
import { foodList } from './texts';

type Props = {
  meal: SavedMeal;
  onSelect: () => void;
};

export function FilaComidaGuardada({ meal, onSelect }: Props) {
  return (
    <li className="border-b border-line">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onSelect}
        className="-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-3 text-left hover:bg-surface"
      >
        <span className="font-semibold text-ink">{meal.name}</span>
        <LineaCarta
          className="mt-1 text-sm text-ink-soft"
          label={foodList(meal.items.map(({ food_name }) => food_name))}
          value={<span className="font-semibold text-ink">{formatKcal(meal.totals.kcal)}</span>}
        />
      </button>
    </li>
  );
}
