import { useId } from 'react';
import { Link } from 'react-router';

import { LineaCarta } from '../../components/LineaCarta';
import { formatGrams } from '../../lib/format';
import type { FoodDetail } from './api';
import type { FoodLinkState } from './navigation';
import { RECIPE_HINT, RECIPE_TITLE } from './texts';

type Props = {
  components: FoodDetail['components'];
  linkState: FoodLinkState;
};

export function ListaIngredientes({ components, linkState }: Props) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="headline text-xl">
        {RECIPE_TITLE}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">{RECIPE_HINT}</p>
      <ul className="mt-3 border-t border-line">
        {components.map((component) => (
          <li key={component.position} className="border-b border-line">
            <Link
              to={`/alimentos/${component.food_id}`}
              state={linkState}
              className="-mx-2 block rounded-lg px-2 py-2.5 hover:bg-surface"
            >
              <LineaCarta
                label={component.name}
                value={<span className="font-semibold">{formatGrams(component.grams)}</span>}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
