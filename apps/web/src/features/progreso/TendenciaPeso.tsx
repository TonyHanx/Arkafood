import { useState } from 'react';

import { addDays } from '../../lib/dates';
import { formatAverageWeight, formatWeight } from '../../lib/format';
import { WEIGHT_DAYS, type WeightPoint } from './api';
import { GraficoPeso } from './lazyCharts';
import { type LegendItem, Leyenda } from './Leyenda';
import { MarcoGrafico } from './MarcoGrafico';
import { SelectorPeriodo } from './SelectorPeriodo';
import { TablaDatos } from './TablaDatos';
import {
  AVERAGE_WEIGHT,
  DAILY_WEIGHT,
  DATE,
  noWeightsText,
  shortDayLabel,
  trendText,
  WEIGHT_PERIOD,
  WEIGHT_TITLE,
} from './texts';

const PERIODS = [30, WEIGHT_DAYS] as const;
const LEGEND: LegendItem[] = [
  { swatch: 'average', label: AVERAGE_WEIGHT },
  { swatch: 'weight', label: DAILY_WEIGHT },
];

type Props = {
  points: WeightPoint[];
  today: string;
};

export function TendenciaPeso({ points, today }: Props) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const firstDay = addDays(today, 1 - days);
  const shown = points.filter(({ date }) => date >= firstDay);

  return (
    <div className="mt-6">
      <SelectorPeriodo
        legend={WEIGHT_PERIOD}
        options={PERIODS}
        selected={days}
        onSelect={setDays}
      />
      {shown.length === 0 ? (
        <p className="mt-3 text-ink-soft">{noWeightsText(days)}</p>
      ) : (
        <>
          <p className="mt-3 mb-3">{trendText(shown, days)}</p>
          <Leyenda items={LEGEND} />
          <MarcoGrafico>
            <GraficoPeso points={shown} days={days} today={today} />
          </MarcoGrafico>
          <TablaDatos
            caption={WEIGHT_TITLE}
            columns={[DATE, DAILY_WEIGHT, AVERAGE_WEIGHT]}
            rows={shown
              .toReversed()
              .map(({ date, weight_kg, average_kg }) => [
                shortDayLabel(date, today),
                formatWeight(weight_kg),
                formatAverageWeight(average_kg),
              ])}
          />
        </>
      )}
    </div>
  );
}
