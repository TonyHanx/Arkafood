import { type ReactNode, useId, useState } from 'react';

import { textButton } from '../../components/buttonStyles';
import { FilaComidaGuardada } from '../diario/FilaComidaGuardada';
import { type SavedMeal, useSavedMeals } from '../diario/savedMeals';
import { SAVED_MEALS } from '../diario/texts';
import { type FoodSummary, type LastAmount, useOwnList, useRecentFoods } from './api';
import { ResultadoAlimento } from './ResultadoAlimento';
import { ALL_FOODS, CREATED_BY_YOU_LIST, FAVORITES, RECENT, showAll, SHOW_LESS } from './texts';

const SHORT_LIST = 5;

type Choice = { food: FoodSummary; lastAmount?: LastAmount };

type Props = {
  onSelect: (choice: Choice) => void;
  onSelectMeal: (meal: SavedMeal) => void;
};

/**
 * What you use most, above the catalog while the search is empty. They are shortcuts: while
 * they load or if they fail, the catalog below is still there.
 */
export function TusAlimentos({ onSelect, onSelectMeal }: Props) {
  const recent = useRecentFoods();
  const savedMeals = useSavedMeals();
  const favorites = useOwnList('favorite');
  const mine = useOwnList('mine');

  function foodRows(choices: Choice[]) {
    return choices.map((choice) => (
      <ResultadoAlimento
        key={choice.food.id}
        food={choice.food}
        lastAmount={choice.lastAmount}
        onSelect={() => onSelect(choice)}
      />
    ));
  }

  const lists = [
    {
      title: RECENT,
      rows: foodRows((recent.data ?? []).map((food) => ({ food, lastAmount: food.last_amount }))),
    },
    {
      title: SAVED_MEALS,
      rows: (savedMeals.data ?? []).map((meal) => (
        <FilaComidaGuardada key={meal.id} meal={meal} onSelect={() => onSelectMeal(meal)} />
      )),
    },
    { title: FAVORITES, rows: foodRows((favorites.data?.items ?? []).map((food) => ({ food }))) },
    {
      title: CREATED_BY_YOU_LIST,
      rows: foodRows((mine.data?.items ?? []).map((food) => ({ food }))),
    },
  ].filter(({ rows }) => rows.length > 0);

  if (lists.length === 0) {
    return null;
  }
  return (
    <>
      {lists.map(({ title, rows }) => (
        <ListaCorta key={title} title={title} rows={rows} />
      ))}
      <h2 className="headline mt-10 text-xl">{ALL_FOODS}</h2>
    </>
  );
}

type ListaProps = {
  title: string;
  rows: ReactNode[];
};

function ListaCorta({ title, rows }: ListaProps) {
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section aria-labelledby={titleId} className="mt-8">
      <h2 id={titleId} className="headline text-xl">
        {title}
      </h2>
      <ul aria-labelledby={titleId} className="mt-2 border-t border-line">
        {isOpen ? rows : rows.slice(0, SHORT_LIST)}
      </ul>
      {rows.length > SHORT_LIST && (
        <button
          type="button"
          aria-expanded={isOpen}
          className={`${textButton} mt-2`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? SHOW_LESS : showAll(rows.length)}
        </button>
      )}
    </section>
  );
}
