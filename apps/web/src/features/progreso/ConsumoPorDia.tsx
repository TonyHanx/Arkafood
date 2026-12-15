import { formatGrams, formatKcal } from '../../lib/format';
import type { DayStats } from './api';
import type { IntakeDay } from './GraficoConsumo';
import { GraficoConsumo } from './lazyCharts';
import { Leyenda } from './Leyenda';
import { MarcoGrafico } from './MarcoGrafico';
import { TablaDatos } from './TablaDatos';
import { CONSUMED, currentTargetLabel, DATE, NOTHING_LOGGED, shortDayLabel, TARGET } from './texts';

const NUTRIENTS = {
  kcal: { swatch: 'kcal', fill: 'var(--accent)', format: formatKcal },
  protein_g: { swatch: 'protein', fill: 'var(--protein)', format: formatGrams },
} as const;

type Props = {
  title: string;
  nutrient: keyof typeof NUTRIENTS;
  daily: DayStats[];
  today: string;
};

export function ConsumoPorDia({ title, nutrient, daily, today }: Props) {
  const { swatch, fill, format } = NUTRIENTS[nutrient];
  const days: IntakeDay[] = daily.map(({ date, has_entries, totals, targets }) => ({
    date,
    value: has_entries ? totals[nutrient] : null,
    target: targets?.[nutrient] ?? null,
  }));
  const currentTarget = days.at(-1)?.target ?? null;

  return (
    <section aria-label={title} className="mt-8">
      <h3 className="headline mb-1 text-lg">{title}</h3>
      <Leyenda
        items={[
          { swatch, label: CONSUMED },
          ...(currentTarget === null
            ? []
            : [{ swatch: 'target', label: currentTargetLabel(format(currentTarget)) } as const]),
        ]}
      />
      <MarcoGrafico>
        <GraficoConsumo days={days} today={today} fill={fill} format={format} />
      </MarcoGrafico>
      <TablaDatos
        caption={title}
        columns={[DATE, CONSUMED, TARGET]}
        rows={days
          .toReversed()
          .map(({ date, value, target }) => [
            shortDayLabel(date, today),
            value === null ? NOTHING_LOGGED : format(value),
            target === null ? '—' : format(target),
          ])}
      />
    </section>
  );
}
