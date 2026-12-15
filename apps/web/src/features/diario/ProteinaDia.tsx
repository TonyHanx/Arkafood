import { useId } from 'react';

import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams } from '../../lib/format';
import type { DayProtein } from './dayEntries';
import { isMainMeal, mealName } from './meals';
import {
  animalProteinText,
  mealProteinGuide,
  plantProteinText,
  PROTEIN_BY_MEAL,
  PROTEIN_OF_THE_DAY,
  PROTEIN_TODAY,
  TOP_PROTEIN_FOODS,
} from './texts';

const SHOWN_FOODS = 3;

type Props = {
  protein: DayProtein;
  isToday: boolean;
};

export function ProteinaDia({ protein, isToday }: Props) {
  const headingId = useId();
  const { animal_pct, by_meal, per_meal_reference_g: reference, top_foods } = protein;

  return (
    <section aria-labelledby={headingId} className="mt-6 border-t border-line pt-4">
      <h2 id={headingId} className="headline text-lg">
        {isToday ? PROTEIN_TODAY : PROTEIN_OF_THE_DAY}
      </h2>
      <div aria-hidden="true" className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full">
        {animal_pct > 0 && <div className="bg-protein" style={{ width: `${animal_pct}%` }} />}
        {animal_pct < 100 && <div className="protein-stripes flex-1" />}
      </div>
      <ul className="mt-2 flex flex-wrap justify-between gap-x-4 text-sm">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-protein" />
          {animalProteinText(protein)}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="protein-stripes size-3 rounded-sm" />
          {plantProteinText(protein)}
        </li>
      </ul>
      <h3 className="mt-4 text-sm text-ink-soft">{TOP_PROTEIN_FOODS}</h3>
      <ul className="text-sm">
        {top_foods.slice(0, SHOWN_FOODS).map(({ food_id, name, protein_g }) => (
          <li key={food_id} className="py-0.5">
            <LineaCarta label={name} value={formatGrams(protein_g)} />
          </li>
        ))}
      </ul>
      <h3 className="mt-4 text-sm text-ink-soft">{PROTEIN_BY_MEAL}</h3>
      <ProteinaPorComida meals={by_meal} reference={reference} />
    </section>
  );
}

type ProteinaPorComidaProps = {
  meals: DayProtein['by_meal'];
  reference: number | null;
};

function ProteinaPorComida({ meals, reference }: ProteinaPorComidaProps) {
  // Room after the guide, so a meal that goes past it can be seen going past.
  const scaleG = Math.max(...meals.map((meal) => meal.protein_g), (reference ?? 0) * 1.5);

  return (
    <>
      <ul className="text-sm">
        {meals.map(({ meal, protein_g }) => (
          <li key={meal} className="flex items-center gap-3 py-0.5">
            <span className="w-26 shrink-0">{mealName(meal)}</span>
            <span aria-hidden="true" className="relative h-2 flex-1 rounded-full bg-line">
              <span
                className="block h-full rounded-full bg-protein"
                style={{ width: `${(protein_g / scaleG) * 100}%` }}
              />
              {reference !== null && isMainMeal(meal) && (
                <span
                  className="absolute -inset-y-1 w-0.5 bg-ink"
                  style={{ left: `${(reference / scaleG) * 100}%` }}
                />
              )}
            </span>
            <span className="w-14 shrink-0 text-right">{formatGrams(protein_g)}</span>
          </li>
        ))}
      </ul>
      {reference !== null && meals.some(({ meal }) => isMainMeal(meal)) && (
        <p className="mt-1.5 text-sm text-ink-soft">{mealProteinGuide(reference)}</p>
      )}
    </>
  );
}
