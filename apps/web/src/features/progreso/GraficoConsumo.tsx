import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatWeekday } from '../../lib/dates';
import { formatKcalNumber as formatWhole } from '../../lib/format';
import { labeledPositions } from './chartScale';
import {
  AXIS_LINE,
  CHART_HEIGHT,
  CURSOR_BAND,
  INITIAL_SIZE,
  MARGIN,
  TICK,
  TICK_MARGIN,
} from './chartStyles';
import { EtiquetaGrafico } from './EtiquetaGrafico';
import { CONSUMED, dayLabel, NOTHING_LOGGED, shortDayLabel, TARGET, TODAY } from './texts';

const DAYS_WITH_WEEKDAY = 8;

/** One day of kcal or protein. Without entries there is no value, which is not zero. */
export type IntakeDay = { date: string; value: number | null; target: number | null };

type Props = {
  days: IntakeDay[];
  today: string;
  fill: 'var(--accent)' | 'var(--protein)';
  format: (value: number) => string;
};

export function GraficoConsumo({ days, today, fill, format }: Props) {
  function axisLabel(date: string): string {
    if (days.length > DAYS_WITH_WEEKDAY) {
      return shortDayLabel(date, today);
    }
    return date === today ? TODAY : formatWeekday(date);
  }

  return (
    <ResponsiveContainer height={CHART_HEIGHT} initialDimension={INITIAL_SIZE}>
      <ComposedChart data={days} margin={MARGIN} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="date"
          ticks={labeledPositions(days.length).flatMap((index) => days[index]?.date ?? [])}
          interval={0}
          tickFormatter={axisLabel}
          tick={TICK}
          tickLine={false}
          tickMargin={TICK_MARGIN}
          axisLine={AXIS_LINE}
        />
        <YAxis
          tickFormatter={formatWhole}
          tickCount={4}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={CURSOR_BAND}
          content={({ active, payload }) => {
            const day = payload?.[0]?.payload as IntakeDay | undefined;
            return active && day ? (
              <EtiquetaGrafico
                title={dayLabel(day.date, today)}
                lines={[
                  day.value === null
                    ? { value: NOTHING_LOGGED }
                    : { value: format(day.value), name: CONSUMED.toLowerCase() },
                  ...(day.target === null
                    ? []
                    : [{ value: format(day.target), name: TARGET.toLowerCase() }]),
                ]}
              />
            ) : null;
          }}
        />
        <Bar
          dataKey="value"
          fill={fill}
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        />
        <Line
          dataKey="target"
          type="step"
          stroke="var(--ink)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
