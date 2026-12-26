import { type DialReading, type GoalKind, readDial } from '../../components/dial';
import { Esfera } from '../../components/Esfera';
import { IconoFlechaArriba } from '../../components/iconos';
import { Medalla } from '../../components/Medalla';
import {
  formatGrams,
  formatKcal,
  formatKcalNumber,
  formatNumber,
  towardGoal,
} from '../../lib/format';
import { useCountUp } from '../../lib/useCountUp';
import type { DiaryDay } from './dayEntries';
import {
  DAY_SUMMARY,
  KCAL_EATEN,
  KCAL_LEFT,
  KCAL_OVER,
  kcalOnScreen,
  MACRO_NAMES,
  macroGoalLine,
  spokenMacro,
} from './texts';

const COUNT_MS = 400;

type Props = {
  day: DiaryDay;
  /** The same day the last time it was on screen: the kcal count from there. */
  lastSeen?: DiaryDay;
};

/** PaginaHoy reads the kcal aloud in one sentence; each macro has its own. */
export function ResumenDia({ day, lastSeen }: Props) {
  const { totals, targets } = day;
  // The ring moves with the number, at the same pace (spec 9.6).
  const eaten = useCountUp(totals.kcal, lastSeen?.totals.kcal ?? totals.kcal, COUNT_MS);

  return (
    <section aria-label={DAY_SUMMARY}>
      {targets ? (
        <>
          <EsferaKcal eaten={eaten} target={targets.kcal} />
          <ul className="mt-3 grid grid-cols-3 gap-1">
            <MacroDia
              name={MACRO_NAMES.protein}
              grams={totals.protein_g}
              goal={targets.protein_g}
              kind="target"
            />
            <MacroDia
              name={MACRO_NAMES.carbs}
              grams={totals.carbs_g}
              goal={targets.carbs_g}
              kind="limit"
            />
            <MacroDia
              name={MACRO_NAMES.fat}
              grams={totals.fat_g}
              goal={targets.fat_g}
              kind="limit"
            />
          </ul>
        </>
      ) : (
        <p aria-hidden="true" className="py-8 text-center">
          <span className="block text-ink-soft">{KCAL_EATEN}</span>
          <span className="scoreboard text-hero lg:text-hero-lg">{formatKcalNumber(eaten)}</span>
          <span className="headline ml-2 text-xl">kcal</span>
        </p>
      )}
      {(totals.fiber_g > 0 || totals.alcohol_g > 0) && (
        <p className="mt-3 flex flex-wrap justify-center gap-x-4 text-sm text-ink-soft">
          {totals.fiber_g > 0 && (
            <span>
              Fibra: {formatGrams(totals.fiber_g)}
              {targets && ` de ${formatGrams(targets.fiber_g)}`}
            </span>
          )}
          {totals.alcohol_g > 0 && <span>Alcohol: {formatGrams(totals.alcohol_g)}</span>}
        </p>
      )}
    </section>
  );
}

type EsferaKcalProps = {
  eaten: number;
  target: number;
};

function EsferaKcal({ eaten: eatenKcal, target }: EsferaKcalProps) {
  // The ring reads the whole kcal on screen: it goes past the goal when the text says so.
  const { eaten, left } = kcalOnScreen(eatenKcal, target);
  const { state, warning } = readDial(eaten, target, 'limit');
  const isOver = state === 'over';

  return (
    <Esfera
      value={eaten}
      goal={target}
      kind="limit"
      variant="day"
      className="mx-auto size-60 lg:size-72"
      figure={`${isOver ? '+' : ''}${formatKcalNumber(Math.abs(left))}`}
      figureClassName={warning ? 'text-warning' : ''}
    >
      <span className={`mt-2 text-xs ${warning ? 'font-semibold text-warning' : 'text-ink-soft'}`}>
        {isOver ? KCAL_OVER : KCAL_LEFT}
      </span>
      <span className="text-xs text-ink-soft">
        <strong className="font-semibold text-ink">{formatKcalNumber(eaten)}</strong> de{' '}
        {formatKcal(target)}
      </span>
    </Esfera>
  );
}

/** The color of what a macro dial says under its name. */
function goalLineColor({ state, warning }: DialReading): string {
  if (state === 'progress') {
    return 'text-ink-soft';
  }
  if (state === 'achieved') {
    return 'font-bold text-accent-ink';
  }
  return `font-bold ${warning ? 'text-warning' : 'text-ink'}`;
}

type MacroDiaProps = {
  name: string;
  grams: number;
  goal: number;
  kind: GoalKind;
};

function MacroDia({ name, grams, goal, kind }: MacroDiaProps) {
  // Targets are whole grams. Protein is met by the rule of the API, the one Progreso counts;
  // a limit is passed when the whole grams on screen go past it, so "+0 g" never shows.
  const shown = Math.round(towardGoal(grams, goal));
  const value = kind === 'target' ? grams : shown;
  const reading = readDial(value, goal, kind);
  const { state } = reading;

  return (
    <li className="flex min-w-0 flex-col items-center text-center">
      <Esfera
        value={value}
        goal={goal}
        kind={kind}
        variant="macro"
        className="size-22"
        figure={formatNumber(shown)}
      />
      <span className="mt-1 text-sm font-bold">{name}</span>
      <span
        aria-hidden="true"
        className={`inline-flex items-center gap-1 text-xs ${goalLineColor(reading)}`}
      >
        {state === 'achieved' && <Medalla />}
        {state === 'over' && <IconoFlechaArriba className="size-3.5" strokeWidth={2.5} />}
        {macroGoalLine(shown, goal, state)}
      </span>
      <span className="sr-only">{spokenMacro(shown, goal, state)}</span>
    </li>
  );
}
