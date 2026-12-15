import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { primaryButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { formatAverageWeight } from '../../lib/format';
import { useMe } from '../../lib/session';
import { useWeights, type WeightPoint } from './api';
import { EsqueletoSeccion } from './EsqueletoSeccion';
import { HojaPeso } from './HojaPeso';
import { ListaPesos } from './ListaPesos';
import { TendenciaPeso } from './TendenciaPeso';
import {
  AVERAGE_WEIGHT,
  CORRECT_WEIGHT_TODAY,
  lastWeightHint,
  lastWeightText,
  LOG_WEIGHT_TODAY,
  NO_RECENT_WEIGHTS,
  SAVING,
  TARGETS_ARE_CUSTOM,
  TARGETS_USE_AVERAGE,
  WEIGHT_TITLE,
  weightOf,
} from './texts';
import { useWeightActions } from './useWeightActions';

type Props = {
  today: string;
};

export function SeccionPeso({ today }: Props) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const weights = useWeights(today);
  const { saveWeight, deleteWeight, isPending } = useWeightActions();

  const points = weights.data ?? [];
  const weightOn = (date: string | null) => points.find((point) => point.date === date);
  const editing = weightOn(editingDate);
  const lastWeight = points.at(-1);

  function handleSave(date: string, weightKg: number) {
    saveWeight(date, weightKg, !editing);
    setEditingDate(null);
  }

  // The row of a deleted weight goes away, so it cannot get the focus back.
  function handleDelete({ date, weight_kg }: WeightPoint) {
    deleteWeight(date, weight_kg);
    flushSync(() => setEditingDate(null));
    headingRef.current?.focus();
  }

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className="headline text-xl outline-none">
        {WEIGHT_TITLE}
      </h2>
      {weights.data ? (
        <>
          {lastWeight ? (
            <ResumenPeso lastWeight={lastWeight} today={today} />
          ) : (
            <p className="mt-1 max-w-prose text-ink-soft">{NO_RECENT_WEIGHTS}</p>
          )}
          <button
            type="button"
            aria-haspopup="dialog"
            className={`${primaryButton} mt-4`}
            onClick={() => setEditingDate(today)}
          >
            {isPending ? SAVING : weightOn(today) ? CORRECT_WEIGHT_TODAY : LOG_WEIGHT_TODAY}
          </button>
          {lastWeight && (
            <>
              <TendenciaPeso points={points} today={today} />
              <ListaPesos
                points={points}
                today={today}
                onSelect={({ date }) => setEditingDate(date)}
              />
            </>
          )}
        </>
      ) : weights.isError ? (
        <div className="mt-4">
          <EstadoError
            message={weights.error.message}
            onRetry={() => void weights.refetch()}
            isRetrying={weights.isFetching}
          />
        </div>
      ) : (
        <EsqueletoSeccion />
      )}
      {editingDate !== null && (
        <HojaPeso
          title={weightOf(editingDate, today)}
          weightKg={editing?.weight_kg}
          hint={!editing && lastWeight ? lastWeightHint(lastWeight) : undefined}
          onSave={(weightKg) => handleSave(editingDate, weightKg)}
          onDelete={() => editing && handleDelete(editing)}
          onClose={() => setEditingDate(null)}
        />
      )}
    </section>
  );
}

type ResumenPesoProps = {
  lastWeight: WeightPoint;
  today: string;
};

function ResumenPeso({ lastWeight, today }: ResumenPesoProps) {
  const { current_targets: targets } = useMe();

  return (
    <>
      <p className="mt-1">
        <span className="block text-ink-soft">{AVERAGE_WEIGHT}</span>{' '}
        <span className="headline text-2xl leading-tight">
          {formatAverageWeight(lastWeight.average_kg)}
        </span>
      </p>
      <p className="mt-1">{lastWeightText(lastWeight, today)}</p>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">
        {targets?.is_custom ? TARGETS_ARE_CUSTOM : TARGETS_USE_AVERAGE}
      </p>
    </>
  );
}
