import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { addDays, daysBetween } from '../../lib/dates';
import { formatAverageWeight, formatNumber, formatWeight } from '../../lib/format';
import type { WeightPoint } from './api';
import { labeledPositions, weightTicks } from './chartScale';
import {
  AXIS_LINE,
  CHART_HEIGHT,
  CURSOR_LINE,
  INITIAL_SIZE,
  MARGIN,
  TICK,
  TICK_MARGIN,
} from './chartStyles';
import { EtiquetaGrafico } from './EtiquetaGrafico';
import { AVERAGE_WEIGHT, DAILY_WEIGHT, dayLabel, shortDayLabel } from './texts';

const MAX_POINTS_WITH_DOTS = 31;
const DOT = { r: 3, fill: 'var(--ink-soft)', stroke: 'var(--bg)', strokeWidth: 1 };

type Props = {
  points: WeightPoint[];
  days: number;
  today: string;
};

type Position = WeightPoint & { position: number };

/** Days without a weight keep their place, so the slope of the line is the real one. */
export function GraficoPeso({ points, days, today }: Props) {
  const firstDay = addDays(today, 1 - days);
  const data: Position[] = points.map((point) => ({
    ...point,
    position: daysBetween(firstDay, point.date),
  }));
  const ticks = weightTicks(points.flatMap(({ weight_kg, average_kg }) => [weight_kg, average_kg]));

  return (
    <ResponsiveContainer height={CHART_HEIGHT} initialDimension={INITIAL_SIZE}>
      <LineChart data={data} margin={MARGIN} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="position"
          type="number"
          domain={[0, days - 1]}
          ticks={labeledPositions(days)}
          interval={0}
          tickFormatter={(position: number) => shortDayLabel(addDays(firstDay, position), today)}
          tick={TICK}
          tickLine={false}
          tickMargin={TICK_MARGIN}
          axisLine={AXIS_LINE}
        />
        <YAxis
          domain={[Math.min(...ticks), Math.max(...ticks)]}
          ticks={ticks}
          interval={0}
          tickFormatter={formatNumber}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          width={40}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={CURSOR_LINE}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as Position | undefined;
            return active && point ? (
              <EtiquetaGrafico
                title={dayLabel(point.date, today)}
                lines={[
                  { value: formatWeight(point.weight_kg), name: DAILY_WEIGHT.toLowerCase() },
                  {
                    value: formatAverageWeight(point.average_kg),
                    name: AVERAGE_WEIGHT.toLowerCase(),
                  },
                ]}
              />
            ) : null;
          }}
        />
        <Line
          dataKey="weight_kg"
          stroke="var(--ink-soft)"
          strokeWidth={1}
          strokeOpacity={0.6}
          dot={points.length <= MAX_POINTS_WITH_DOTS && DOT}
          isAnimationActive={false}
        />
        <Line
          dataKey="average_kg"
          stroke="var(--primary)"
          strokeWidth={3}
          strokeLinecap="round"
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
