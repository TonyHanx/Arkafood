import { useId, useState } from 'react';

import { textButton } from '../../components/buttonStyles';
import { type FoodSummary, type LastAmount, useOwnList, useRecentFoods } from './api';
import { ResultadoAlimento } from './ResultadoAlimento';
import { ALL_FOODS, CREATED_BY_YOU_LIST, FAVORITES, RECENT, showAll, SHOW_LESS } from './texts';

const SHORT_LIST = 5;

type Choice = { food: FoodSummary; lastAmount?: LastAmount };

type Props = {
  onSelect: (choice: Choice) => void;
};

/**
 * What you use most, above the catalog while the search is empty. They are shortcuts: while
 * they load or if they fail, the catalog below is still there.
 */
export function TusAlimentos({ onSelect }: Props) {
  const recent = useRecentFoods();
  const favorites = useOwnList('favorite');
  const mine = useOwnList('mine');
  const lists = [
    {
      title: RECENT,
      choices: (recent.data ?? []).map((food) => ({ food, lastAmount: food.last_amount })),
    },
    { title: FAVORITES, choices: (favorites.data?.items ?? []).map((food) => ({ food })) },
    { title: CREATED_BY_YOU_LIST, choices: (mine.data?.items ?? []).map((food) => ({ food })) },
  ].filter(({ choices }) => choices.length > 0);

  if (lists.length === 0) {
    return null;
  }
  return (
    <>
      {lists.map(({ title, choices }) => (
        <ListaCorta key={title} title={title} choices={choices} onSelect={onSelect} />
      ))}
      <h2 className="headline mt-10 text-xl">{ALL_FOODS}</h2>
    </>
  );
}

type ListaProps = {
  title: string;
  choices: Choice[];
  onSelect: (choice: Choice) => void;
};

function ListaCorta({ title, choices, onSelect }: ListaProps) {
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const shown = isOpen ? choices : choices.slice(0, SHORT_LIST);

  return (
    <section aria-labelledby={titleId} className="mt-8">
      <h2 id={titleId} className="headline text-xl">
        {title}
      </h2>
      <ul aria-labelledby={titleId} className="mt-2 border-t border-line">
        {shown.map((choice) => (
          <ResultadoAlimento
            key={choice.food.id}
            food={choice.food}
            lastAmount={choice.lastAmount}
            onSelect={() => onSelect(choice)}
          />
        ))}
      </ul>
      {choices.length > SHORT_LIST && (
        <button
          type="button"
          aria-expanded={isOpen}
          className={`${textButton} mt-2`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? SHOW_LESS : showAll(choices.length)}
        </button>
      )}
    </section>
  );
}
