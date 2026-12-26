import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { FilaDato } from '../../components/FilaDato';
import { IconoMas } from '../../components/iconos';
import { unitText } from '../../components/textStyles';
import { formatKcalNumber } from '../../lib/format';
import type { DiaryMeal, Placement } from './dayEntries';
import { FilaRegistro } from './FilaRegistro';
import { mealName } from './meals';
import { addToMeal, emptyMeal } from './texts';

type Props = {
  meal: DiaryMeal;
  headingId: string;
  addTo: string;
  isNewEntry: (entryId: string) => boolean;
  onSelectEntry: (placement: Placement) => void;
  /** Next to "Agregar a …": repeat it from the day before, or save it. */
  action?: ReactNode;
};

export function SeccionComida({
  meal,
  headingId,
  addTo,
  isNewEntry,
  onSelectEntry,
  action,
}: Props) {
  const { meal: name, entries, totals } = meal;
  const isEmpty = entries.length === 0;

  return (
    <section aria-labelledby={headingId} className="rounded-2xl bg-surface px-4 pt-3.5 pb-1">
      <h2 id={headingId} tabIndex={-1} className="headline text-lg leading-tight outline-none">
        <FilaDato
          label={mealName(name)}
          value={
            isEmpty ? (
              <span aria-hidden="true" className="font-medium text-ink-soft">
                —
              </span>
            ) : (
              <>
                {formatKcalNumber(totals.kcal)} <span className={unitText}>kcal</span>
              </>
            )
          }
        />
      </h2>
      {isEmpty ? (
        <p className="mt-1 text-sm text-ink-soft">{emptyMeal(name)}</p>
      ) : (
        <ul className="mt-1">
          {entries.map((entry, index) => (
            <li key={entry.id}>
              <FilaRegistro
                entry={entry}
                isNew={isNewEntry(entry.id)}
                onSelect={() => onSelectEntry({ meal: name, index, entry })}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5">
        <Link to={addTo} className={textButton}>
          <IconoMas className="size-4" strokeWidth={2.25} />
          {addToMeal(name)}
        </Link>
        {action}
      </div>
    </section>
  );
}
