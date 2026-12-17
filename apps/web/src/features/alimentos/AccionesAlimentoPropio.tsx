import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { useNotify } from '../../components/notices';
import { type FoodDetail, useFoodChanges } from './api';
import { editFoodPath, editLinkState } from './navigation';
import {
  CREATED_BY_YOU,
  DELETE,
  EDIT,
  FOOD_DELETED,
  FOOD_NOT_DELETED,
  FOOD_NOT_RESTORED,
  FOOD_RESTORED,
  UNDO,
} from './texts';

type Props = {
  food: FoodDetail;
  backTo: string;
};

export function AccionesAlimentoPropio({ food, backTo }: Props) {
  const navigate = useNavigate();
  const notify = useNotify();
  const { archive, restore } = useFoodChanges();
  const [isDeleting, setIsDeleting] = useState(false);

  function undo() {
    restore(food.id).then(
      () => notify({ message: FOOD_RESTORED }),
      (error: Error) => notify({ isError: true, message: `${FOOD_NOT_RESTORED} ${error.message}` }),
    );
  }

  // The diary keeps what was logged: the food is archived, and "Deshacer" brings it back.
  function remove() {
    setIsDeleting(true);
    archive(food.id).then(
      () => {
        notify({ message: FOOD_DELETED, action: { label: UNDO, onPress: undo } });
        void navigate(backTo, { replace: true });
      },
      (error: Error) => {
        setIsDeleting(false);
        notify({ isError: true, message: `${FOOD_NOT_DELETED} ${error.message}` });
      },
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-5">
      <p className="font-semibold">{CREATED_BY_YOU}</p>
      {!food.is_archived && (
        <>
          <Link to={editFoodPath(food.id)} state={editLinkState(backTo)} className={textButton}>
            {EDIT}
          </Link>
          <button type="button" className={textButton} onClick={remove} disabled={isDeleting}>
            {DELETE}
          </button>
        </>
      )}
    </div>
  );
}
