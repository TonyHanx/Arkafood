import { Link, useLocation } from 'react-router';

import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams, formatKcal } from '../../lib/format';
import type { FoodSummary } from './api';
import { MarcaAltaProteina } from './MarcaAltaProteina';
import { foodLinkState } from './navigation';
import { proteinInServing } from './texts';

type Props = {
  food: FoodSummary;
};

export function ResultadoAlimento({ food }: Props) {
  const { search } = useLocation();
  const { per_serving: serving } = food;

  return (
    <li className="border-b border-line">
      <Link
        to={`/alimentos/${food.id}`}
        state={foodLinkState(search)}
        className="-mx-2 block rounded-lg px-2 py-3 hover:bg-surface"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-ink">{food.name}</span>
          {food.high_protein && <MarcaAltaProteina />}
        </span>
        <LineaCarta
          className="mt-1 text-sm text-ink-soft"
          label={proteinInServing(formatGrams(serving.protein_g), food.serving_label)}
          value={<span className="font-semibold text-ink">{formatKcal(serving.kcal)}</span>}
        />
      </Link>
    </li>
  );
}
