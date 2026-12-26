import { BarraProgreso } from '../../components/BarraProgreso';
import { formatGrams, formatKcalNumber } from '../../lib/format';
import { useCountUp } from '../../lib/useCountUp';
import type { DiaryDay } from './dayEntries';
import { FilaMacro } from './FilaMacro';
import { consumedOfTarget, DAY_SUMMARY, headlineLabel } from './texts';

const COUNT_MS = 400;

type Props = {
  day: DiaryDay;
  /** The same day the last time it was on screen: the number counts from there. */
  lastSeen?: DiaryDay;
};

export function ResumenDia({ day, lastSeen }: Props) {
  const { totals, targets } = day;

  return (
    <section aria-label={DAY_SUMMARY}>
      <KcalRestantes day={day} lastSeen={lastSeen} />
      {targets && (
        <>
          {/* PaginaHoy reads this aloud in a full sentence. */}
          <div aria-hidden="true" className="mt-4 flex items-center gap-3">
            <BarraProgreso
              value={totals.kcal}
              max={targets.kcal}
              fill="bg-accent"
              className="h-3 flex-1"
            />
            <span className="text-sm whitespace-nowrap">
              {consumedOfTarget(totals.kcal, targets.kcal)}
            </span>
          </div>
          <ul className="mt-5">
            <FilaMacro
              name="Proteína"
              value={totals.protein_g}
              target={targets.protein_g}
              fill="bg-protein"
            />
            <FilaMacro
              name="Carbohidratos"
              value={totals.carbs_g}
              target={targets.carbs_g}
              fill="bg-carbs"
            />
            <FilaMacro name="Grasa" value={totals.fat_g} target={targets.fat_g} fill="bg-fat" />
          </ul>
        </>
      )}
      <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-ink-soft">
        {totals.fiber_g > 0 && (
          <span>
            Fibra: {formatGrams(totals.fiber_g)}
            {targets && ` de ${formatGrams(targets.fiber_g)}`}
          </span>
        )}
        {totals.alcohol_g > 0 && <span>Alcohol: {formatGrams(totals.alcohol_g)}</span>}
      </p>
    </section>
  );
}

/** What is left, or what was eaten when there are no targets yet. */
function mainKcal({ remaining, totals }: DiaryDay): number {
  return remaining?.kcal ?? totals.kcal;
}

function KcalRestantes({ day, lastSeen }: Props) {
  const kcal = mainKcal(day);
  const shown = useCountUp(kcal, lastSeen ? mainKcal(lastSeen) : kcal, COUNT_MS);

  return (
    <p aria-hidden="true">
      <span className="block text-ink-soft">{day.remaining ? headlineLabel(kcal) : 'Llevas'}</span>
      <span className="scoreboard text-hero text-primary lg:text-hero-lg">
        {formatKcalNumber(Math.abs(shown))}
      </span>
      <span className="headline ml-2 text-xl text-primary">kcal</span>
    </p>
  );
}
