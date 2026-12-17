import { useLocation, useNavigate, useParams } from 'react-router';

import { secondaryButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { useNotify } from '../../components/notices';
import { useDelayedFlag } from '../../lib/useDelayedFlag';
import { AlimentoNoEncontrado } from './AlimentoNoEncontrado';
import { type FoodDetail, isMissingFood, isOwnFood, useFood } from './api';
import { EnlaceVolver } from './EnlaceVolver';
import { editFoodValues } from './foodForm';
import { FormularioAlimento } from './FormularioAlimento';
import { backToSearch, cameFromDetail, foodPath } from './navigation';
import {
  BACK_TO_FOOD,
  CANCEL,
  CHANGES_SAVED,
  EDIT_FOOD_TITLE,
  NOT_EDITABLE_MESSAGE,
  NOT_EDITABLE_TITLE,
} from './texts';

const SKELETON_DELAY_MS = 300;

export function PaginaEditarAlimento() {
  const { id = '' } = useParams();
  const food = useFood(id);
  const showSkeleton = useDelayedFlag(food.isPending, SKELETON_DELAY_MS);

  if (food.isSuccess) {
    return isOwnFood(food.data) && !food.data.is_archived ? (
      <EdicionAlimento food={food.data} />
    ) : (
      <AlimentoNoEncontrado title={NOT_EDITABLE_TITLE} message={NOT_EDITABLE_MESSAGE} />
    );
  }
  if (food.isError) {
    return isMissingFood(food.error) ? (
      <AlimentoNoEncontrado />
    ) : (
      <EstadoError
        message={food.error.message}
        onRetry={() => void food.refetch()}
        isRetrying={food.isFetching}
      />
    );
  }
  return (
    showSkeleton && <div aria-hidden="true" className="h-9 w-2/3 animate-pulse rounded bg-line" />
  );
}

type Props = {
  food: FoodDetail;
};

function EdicionAlimento({ food }: Props) {
  const routerState: unknown = useLocation().state;
  const navigate = useNavigate();
  const notify = useNotify();
  const detail = { to: foodPath(food.id), state: { backTo: backToSearch(routerState) } };

  // Opened from the detail, leaving is a step back; from a link, the detail takes its place.
  function leave() {
    if (cameFromDetail(routerState)) {
      void navigate(-1);
    } else {
      void navigate(detail.to, { replace: true, state: detail.state });
    }
  }

  return (
    <div className="max-w-5xl">
      <title>{`${EDIT_FOOD_TITLE} · ArkaFood`}</title>
      <EnlaceVolver to={detail.to} state={detail.state} label={BACK_TO_FOOD} />
      <h1 className="headline mt-2 text-2xl">{EDIT_FOOD_TITLE}</h1>
      <p className="mt-1 text-ink-soft">{food.name}</p>
      <FormularioAlimento
        defaultValues={editFoodValues(food)}
        foodId={food.id}
        onSaved={() => {
          notify({ message: CHANGES_SAVED });
          leave();
        }}
        cancel={
          <button type="button" className={secondaryButton} onClick={leave}>
            {CANCEL}
          </button>
        }
      />
    </div>
  );
}
