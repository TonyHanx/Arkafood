import { type ReactNode, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router';

import { secondaryButton, textButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { addDays, formatDayTitle } from '../../lib/dates';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import { useToday } from '../../lib/useToday';
import { useDay, usePreviousDay } from './api';
import type { DiaryDay, DiaryMeal, Placement } from './dayEntries';
import { HojaEditar } from './HojaEditar';
import { HojaGuardarComida } from './HojaGuardarComida';
import { type Meal, mealSlug } from './meals';
import { NavegadorFecha } from './NavegadorFecha';
import { addPath, dayFromParams } from './navigation';
import { ProteinaDia } from './ProteinaDia';
import { ResumenDia } from './ResumenDia';
import { SeccionComida } from './SeccionComida';
import { copyDay, repeatMeal, SAVE_MEAL, spokenSummary } from './texts';
import { isPendingEntry, useDiaryActions } from './useDiaryActions';
import { useLastSeenDay } from './useLastSeenDay';

const SKELETON_DELAY_MS = 300;

// On phones the date and the summary are one board from the top edge. The date goes over
// the summary, so its rounded bottom only shows when nothing is under it.
const BOARD_TOP =
  'relative z-1 -mx-4 -mt-6 rounded-b-3xl bg-surface px-2 pt-2 pb-1 ' +
  'lg:static lg:z-auto lg:m-0 lg:rounded-none lg:bg-transparent lg:p-0';
const BOARD = '-mx-4 -mt-6 rounded-b-3xl bg-surface px-4 pt-6 pb-5 lg:m-0 lg:rounded-3xl lg:p-6';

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
      <div className={BOARD_TOP}>
        <NavegadorFecha date={date} today={today} />
      </div>
      <p aria-live="polite" className="sr-only">
        {day.data && !isOtherDay && spokenSummary(day.data)}
      </p>
      {day.data ? (
        <div inert={isOtherDay} className={`lg:mt-8 ${isOtherDay ? 'opacity-60' : ''}`}>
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
  const [saving, setSaving] = useState<Meal | null>(null);
  const { copyEntries } = useDiaryActions(day.date);
  const previousDate = addDays(day.date, -1);
  const previous = usePreviousDay(previousDate).data;
  const previousMeals = previous?.meals.filter(({ entries }) => entries.length > 0) ?? [];
  const isEmpty = day.meals.every(({ entries }) => entries.length === 0);
  const isYesterday = day.date === today;
  const lastSeen = useLastSeenDay(day);
  const [seenIds] = useState(
    () => lastSeen && new Set(lastSeen.meals.flatMap(({ entries }) => entries.map(({ id }) => id))),
  );

  // The entry may be gone or in another meal, so its button cannot get the focus back.
  function closeAndFocus(meal: Meal) {
    flushSync(() => setEditing(null));
    document.getElementById(mealHeadingId(meal))?.focus();
  }

  // The button goes away with the copy, so the focus moves to the meal that received it.
  function copy(meals: DiaryMeal[], meal?: Meal) {
    copyEntries(previousDate, meals, meal);
    const [first] = meals;
    if (first) {
      document.getElementById(mealHeadingId(first.meal))?.focus();
    }
  }

  function mealAction({ meal, entries }: DiaryMeal): ReactNode {
    if (entries.length > 0) {
      // A saved meal is made from what the API has, not from entries still on their way.
      return (
        !entries.some(isPendingEntry) && (
          <button
            type="button"
            aria-haspopup="dialog"
            className={textButton}
            onClick={() => setSaving(meal)}
          >
            {SAVE_MEAL}
          </button>
        )
      );
    }
    const source = previousMeals.find((previousMeal) => previousMeal.meal === meal);
    return (
      source && (
        <button type="button" className={textButton} onClick={() => copy([source], meal)}>
          {repeatMeal(meal, source.totals.kcal, isYesterday)}
        </button>
      )
    );
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-x-10">
      {/* It only stays in place in windows where it fits whole. */}
      <div
        className={`${BOARD} lg:self-start lg:[@media(min-height:40rem)]:sticky lg:[@media(min-height:40rem)]:top-10`}
      >
        <ResumenDia day={day} lastSeen={lastSeen} />
      </div>
      <div className="mt-4 space-y-2.5 lg:mt-0">
        {isEmpty && previous && previousMeals.length > 0 && (
          <button
            type="button"
            className={`${secondaryButton} mb-1.5 w-full`}
            onClick={() => copy(previousMeals)}
          >
            {copyDay(previous.totals.kcal, isYesterday)}
          </button>
        )}
        {day.meals.map((meal) => (
          <SeccionComida
            key={meal.meal}
            meal={meal}
            headingId={mealHeadingId(meal.meal)}
            addTo={addPath(meal.meal, day.date, today)}
            isNewEntry={(id) => seenIds !== undefined && !seenIds.has(id)}
            onSelectEntry={setEditing}
            action={mealAction(meal)}
          />
        ))}
        {day.totals.protein_g > 0 && (
          <ProteinaDia protein={day.protein} isToday={day.date === today} />
        )}
      </div>
      {editing && (
        <HojaEditar
          placement={editing}
          date={day.date}
          onDone={closeAndFocus}
          onClose={() => setEditing(null)}
        />
      )}
      {saving && (
        <HojaGuardarComida date={day.date} meal={saving} onClose={() => setSaving(null)} />
      )}
    </div>
  );
}

function EsqueletoDia() {
  return (
    <div
      aria-hidden="true"
      className="lg:mt-8 lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-x-10"
    >
      <div className={BOARD}>
        <div className="mx-auto size-60 animate-pulse rounded-full bg-bg lg:size-72" />
        <div className="mt-3 grid grid-cols-3 justify-items-center gap-1">
          <div className="size-22 animate-pulse rounded-full bg-bg" />
          <div className="size-22 animate-pulse rounded-full bg-bg" />
          <div className="size-22 animate-pulse rounded-full bg-bg" />
        </div>
      </div>
      <div className="mt-4 space-y-2.5 lg:mt-0">
        <div className="h-36 animate-pulse rounded-2xl bg-surface" />
        <div className="h-24 animate-pulse rounded-2xl bg-surface" />
      </div>
    </div>
  );
}
