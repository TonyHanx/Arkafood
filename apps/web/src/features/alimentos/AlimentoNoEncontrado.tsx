import { Link } from 'react-router';

import { primaryButton } from '../../components/buttonStyles';
import { FOOD_NOT_FOUND_MESSAGE, FOOD_NOT_FOUND_TITLE, SEARCH_FOODS } from './texts';

type Props = {
  title?: string;
  message?: string;
};

export function AlimentoNoEncontrado({
  title = FOOD_NOT_FOUND_TITLE,
  message = FOOD_NOT_FOUND_MESSAGE,
}: Props) {
  return (
    <div className="mt-2">
      <title>{`${title} · ArkaFood`}</title>
      <h1 className="headline text-2xl">{title}</h1>
      <p className="mt-2 text-ink-soft">{message}</p>
      <Link to="/agregar" className={`${primaryButton} mt-6`}>
        {SEARCH_FOODS}
      </Link>
    </div>
  );
}
