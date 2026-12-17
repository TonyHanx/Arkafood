import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';

import { secondaryButton } from '../../components/buttonStyles';
import { EnlaceVolver } from './EnlaceVolver';
import { newFoodValues } from './foodForm';
import { FormularioAlimento } from './FormularioAlimento';
import { backToSearch, NAME_PARAM, newFoodState } from './navigation';
import { BACK_TO_SEARCH, CANCEL, FORM_LEAD, NEW_FOOD_TITLE } from './texts';

export function PaginaNuevoAlimento() {
  const [searchParams] = useSearchParams();
  const routerState: unknown = useLocation().state;
  const navigate = useNavigate();
  const backTo = backToSearch(routerState);
  const [defaultValues] = useState(() => newFoodValues(searchParams.get(NAME_PARAM)?.trim() ?? ''));

  return (
    <div className="max-w-5xl">
      <title>{`${NEW_FOOD_TITLE} · ArkaFood`}</title>
      <EnlaceVolver to={backTo} label={BACK_TO_SEARCH} />
      <h1 className="headline mt-2 text-2xl">{NEW_FOOD_TITLE}</h1>
      <p className="mt-1 text-ink-soft">{FORM_LEAD}</p>
      <FormularioAlimento
        defaultValues={defaultValues}
        // Back where it was looked for, with the food ready to add.
        onSaved={(food) => void navigate(backTo, { replace: true, state: newFoodState(food) })}
        cancel={
          <Link to={backTo} className={secondaryButton}>
            {CANCEL}
          </Link>
        }
      />
    </div>
  );
}
