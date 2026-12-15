import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router';

import { EstadoError } from '../../components/EstadoError';
import { formatDayTitle } from '../../lib/dates';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import { useToday } from '../../lib/useToday';
import { useDay } from './api';
import type { DiaryDay, Placement } from './dayEntries';
import { HojaEditar } from './HojaEditar';
import { type Meal, mealSlug } from './meals';
import { NavegadorFecha } from './NavegadorFecha';
import { addPath, dayFromParams } from './navigation';
import { ProteinaDia } from './ProteinaDia';
import { ResumenDia } from './ResumenDia';
import { SeccionComida } from './SeccionComida';
import { spokenSummary } from './texts';
import { useLastSeenDay } from './useLastSeenDay';

const SKELETON_DELAY_MS = 300;

export function PaginaHoy() {
  const today = useToday();
  const [searchParams] = useSearchParams();
  const date = dayFromParams(searchParams, today);
  const day = useDay(date);
  const showSkeleton = useDelayedFlag(day.isPending, SKELETON_DELAY_MS);
  const isOtherDay = day.isPlaceholderData;

  return (
    <>
      <title>{`${date === today ? 'Hoy' : formatDayTitle(date)} · ArkaFood`}</title>
      <NavegadorFecha date={date} today={today} />
      <p aria-live="polite" className="sr-only">
        {day.data && !isOtherDay && spokenSummary(day.data)}
      </p>
      {day.data ? (
        <div inert={isOtherDay} className={`mt-5 lg:mt-8 ${isOtherDay ? 'opacity-60' : ''}`}>
          <Dia key={day.data.date} day={day.data} today={today} />
        </div>
      ) : day.isError ? (
        <div className="mt-5">
          <EstadoError
            message={day.error.message}
            onRetry={() => void day.refetch()}
            isRetrying={day.isFetching}
          />
        </div>
      ) : (
        showSkeleton && <EsqueletoDia />
      )}
    </>
  );
}

function mealHeadingId(meal: Meal): string {
  return `comida-${mealSlug(meal)}`;
}

type DiaProps = {
  day: DiaryDay;
  today: string;
};

function Dia({ day, today }: DiaProps) {
  const [editing, setEditing] = useState<Placement | null>(null);
  const lastSeen = useLastSeenDay(day);
  const [seenIds] = useState(
    () => lastSeen && new Set(lastSeen.meals.flatMap(({ entries }) => entries.map(({ id }) => id))),
  );

  // The entry may be gone or in another meal, so its button cannot get the focus back.
  function closeAndFocus(meal: Meal) {
    flushSync(() => setEditing(null));
    document.getElementById(mealHeadingId(meal))?.focus();
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-x-16">
      {/* It only stays in place in windows where it fits whole. */}
      <div className="lg:self-start lg:[@media(min-height:52rem)]:sticky lg:[@media(min-height:52rem)]:top-10">
        <ResumenDia day={day} lastSeen={lastSeen} />
        {day.totals.protein_g > 0 && (
          <ProteinaDia protein={day.protein} isToday={day.date === today} />
        )}
      </div>
      <div className="mt-8 lg:mt-0">
        {day.meals.map((meal) => (
          <SeccionComida
            key={meal.meal}
            meal={meal}
            headingId={mealHeadingId(meal.meal)}
            addTo={addPath(meal.meal, day.date, today)}
            isNewEntry={(id) => seenIds !== undefined && !seenIds.has(id)}
            onSelectEntry={setEditing}
          />
        ))}
      </div>
      {editing && (
        <HojaEditar
          placement={editing}
          date={day.date}
          onDone={closeAndFocus}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function EsqueletoDia() {
  return (
    <div aria-hidden="true" className="mt-5 max-w-md">
      <div className="h-5 w-24 animate-pulse rounded bg-line" />
      <div className="mt-2 h-14 w-52 animate-pulse rounded bg-line" />
      <div className="mt-5 h-3 w-full animate-pulse rounded bg-line" />
      <div className="mt-6 h-28 w-full animate-pulse rounded bg-line" />
      <div className="mt-8 h-48 w-full animate-pulse rounded bg-line" />
    </div>
  );
}
