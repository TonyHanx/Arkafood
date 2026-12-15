import { type Notice, useNotify } from '../../components/notices';
import { isClientError } from '../../lib/api';
import { useDeleteWeight, useSaveWeight, type WeightChange } from './api';
import {
  RETRY,
  UNDO,
  WEIGHT_CORRECTED,
  WEIGHT_DELETED,
  WEIGHT_LOGGED,
  WEIGHT_NOT_DELETED,
  WEIGHT_NOT_RESTORED,
  WEIGHT_NOT_SAVED,
  WEIGHT_RESTORED,
  withNewTarget,
} from './texts';

/**
 * Changes to the weights. Each one waits for the API, because only the API knows whether the
 * targets changed. The notice comes from the request and not from the screen, so it also
 * arrives after leaving it.
 */
export function useWeightActions() {
  const notify = useNotify();
  const { mutateAsync: save, isPending: isSaving } = useSaveWeight();
  const { mutateAsync: remove, isPending: isDeleting } = useDeleteWeight();

  function run(
    request: () => Promise<WeightChange>,
    doneMessage: string,
    failedMessage: string,
    action?: Notice['action'],
  ) {
    request().then(
      ({ new_target_kcal }) =>
        notify({ message: withNewTarget(doneMessage, new_target_kcal), action }),
      (error: Error) =>
        notify({
          isError: true,
          message: `${failedMessage} ${error.message}`,
          action: isClientError(error)
            ? undefined
            : { label: RETRY, onPress: () => run(request, doneMessage, failedMessage, action) },
        }),
    );
  }

  function saveWeight(date: string, weight_kg: number, isNew: boolean) {
    run(
      () => save({ date, weight_kg }),
      isNew ? WEIGHT_LOGGED : WEIGHT_CORRECTED,
      WEIGHT_NOT_SAVED,
    );
  }

  function deleteWeight(date: string, weight_kg: number) {
    run(() => remove(date), WEIGHT_DELETED, WEIGHT_NOT_DELETED, {
      label: UNDO,
      onPress: () => run(() => save({ date, weight_kg }), WEIGHT_RESTORED, WEIGHT_NOT_RESTORED),
    });
  }

  return { saveWeight, deleteWeight, isPending: isSaving || isDeleting };
}
