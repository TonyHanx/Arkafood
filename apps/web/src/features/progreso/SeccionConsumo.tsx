import { useId, useState } from 'react';
import { Link } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import {
  type DayStats,
  type StatsSummary,
  type SummaryDays,
  useDailyStats,
  useStatsSummary,
} from './api';
import { ConsumoPorDia } from './ConsumoPorDia';
import { EsqueletoSeccion } from './EsqueletoSeccion';
import { PromediosConsumo } from './PromediosConsumo';
import { SelectorPeriodo } from './SelectorPeriodo';
import {
  ADD_FOOD,
  INTAKE_PERIOD,
  INTAKE_TITLE,
  KCAL_BY_DAY,
  noAveragesText,
  PROTEIN_BY_DAY,
} from './texts';

const PERIODS = [7, 30] as const satisfies readonly SummaryDays[];

type Props = {
  today: string;
};

export function SeccionConsumo({ today }: Props) {
  const headingId = useId();
  const [days, setDays] = useState<SummaryDays>(7);
  const summary = useStatsSummary(days, today);
  const daily = useDailyStats(days, today);
  const failed = [summary, daily].filter((query) => query.isLoadingError);
  const isOtherPeriod = summary.isPlaceholderData || daily.isPlaceholderData;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="headline text-xl">
        {INTAKE_TITLE}
      </h2>
      <div className="mt-3">
        <SelectorPeriodo
          legend={INTAKE_PERIOD}
          options={PERIODS}
          selected={days}
          onSelect={setDays}
        />
      </div>
      {failed[0]?.error ? (
        <div className="mt-4">
          <EstadoError
            message={failed[0].error.message}
            onRetry={() => failed.forEach((query) => void query.refetch())}
            isRetrying={failed.some((query) => query.isFetching)}
          />
        </div>
      ) : summary.data && daily.data ? (
        <div inert={isOtherPeriod} className={isOtherPeriod ? 'opacity-60' : undefined}>
          <Consumo summary={summary.data} daily={daily.data} today={today} />
        </div>
      ) : (
        <EsqueletoSeccion />
      )}
    </section>
  );
}

type ConsumoProps = {
  summary: StatsSummary;
  daily: DayStats[];
  today: string;
};

function Consumo({ summary, daily, today }: ConsumoProps) {
  // From the data and not from the selector: while a period loads, the other one is shown.
  const days = daily.length - 1;
  const hasEntriesToday = daily.at(-1)?.has_entries ?? false;

  return (
    <>
      {summary.averages ? (
        <PromediosConsumo summary={summary} averages={summary.averages} days={days} />
      ) : (
        <p className="mt-4 max-w-prose">{noAveragesText(days, hasEntriesToday)}</p>
      )}
      {daily.some((day) => day.has_entries) ? (
        <>
          <ConsumoPorDia title={KCAL_BY_DAY} nutrient="kcal" daily={daily} today={today} />
          <ConsumoPorDia title={PROTEIN_BY_DAY} nutrient="protein_g" daily={daily} today={today} />
        </>
      ) : (
        <Link to="/agregar" className={textButton}>
          {ADD_FOOD}
        </Link>
      )}
    </>
  );
}
