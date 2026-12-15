import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams, formatKcal } from '../../lib/format';
import type { StatsSummary } from './api';
import {
  AVERAGE_KCAL,
  AVERAGE_PROTEIN,
  daysOnTargetText,
  loggedDaysText,
  NEAR_KCAL_TARGET,
  NEAR_MEANS,
  REACHED_PROTEIN_TARGET,
} from './texts';

type Props = {
  summary: StatsSummary;
  averages: NonNullable<StatsSummary['averages']>;
  days: number;
};

export function PromediosConsumo({ summary, averages, days }: Props) {
  const { logged_days, kcal_on_target, protein_on_target } = summary;

  return (
    <>
      <p className="mt-4 text-ink-soft">{loggedDaysText(summary, days)}</p>
      <ul className="mt-2">
        <Linea label={AVERAGE_KCAL} value={formatKcal(averages.kcal)} />
        <Linea label={AVERAGE_PROTEIN} value={formatGrams(averages.protein_g)} />
        {kcal_on_target && (
          <Linea
            label={NEAR_KCAL_TARGET}
            value={daysOnTargetText(kcal_on_target.days, logged_days)}
          />
        )}
        {protein_on_target && (
          <Linea
            label={REACHED_PROTEIN_TARGET}
            value={daysOnTargetText(protein_on_target.days, logged_days)}
          />
        )}
      </ul>
      {kcal_on_target && <p className="mt-1 text-sm text-ink-soft">{NEAR_MEANS}</p>}
    </>
  );
}

function Linea({ label, value }: { label: string; value: string }) {
  return (
    <li className="py-1.5">
      <LineaCarta label={label} value={<span className="font-semibold">{value}</span>} />
    </li>
  );
}
