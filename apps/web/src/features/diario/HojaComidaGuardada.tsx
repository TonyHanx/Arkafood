import { type FormEvent, useState } from 'react';

import { primaryButton, textButton } from '../../components/buttonStyles';
import { CampoSeleccion } from '../../components/CampoSeleccion';
import { Hoja } from '../../components/Hoja';
import { LineaCarta } from '../../components/LineaCarta';
import { MensajeError } from '../../components/MensajeError';
import { useNotify } from '../../components/notices';
import { formatKcal, formatKcalNumber } from '../../lib/format';
import { useToday } from '../../lib/useToday';
import { FormularioNombreComida } from './FormularioNombreComida';
import { type Meal, MEALS, suggestedMeal } from './meals';
import { dayPath } from './navigation';
import {
  isLoggable,
  type SavedMeal,
  type SavedMealItem,
  useLogSavedMeal,
  useRenameSavedMeal,
  useSavedMealChanges,
} from './savedMeals';
import {
  ADDING,
  addedToMeal,
  addToMeal,
  CANCEL,
  CHANGES_SAVED,
  DELETE_SAVED_MEAL,
  entryQuantity,
  GO_TO_DAY,
  GO_TO_TODAY,
  MEAL,
  MEAL_TOTAL,
  macrosText,
  NOTHING_AVAILABLE,
  RENAME,
  SAVE_NAME,
  SAVED_MEAL_DELETED,
  SAVED_MEAL_NOT_DELETED,
  SAVED_MEAL_NOT_RESTORED,
  SAVED_MEAL_RESTORED,
  skippedFoods,
  UNAVAILABLE,
  UNDO,
} from './texts';

const MEAL_OPTIONS = MEALS.map(({ meal, name }) => ({ value: meal, label: name }));

type Props = {
  savedMeal: SavedMeal;
  date: string;
  /** The meal Agregar was opened for; without one, the hour suggests it. */
  meal?: Meal;
  onClose: () => void;
};

export function HojaComidaGuardada({ savedMeal, date, meal, onClose }: Props) {
  const [current, setCurrent] = useState(savedMeal);
  const [isRenaming, setIsRenaming] = useState(false);
  const notify = useNotify();
  const { mutateAsync: rename } = useRenameSavedMeal(current.id);

  async function saveName(name: string) {
    setCurrent(await rename(name));
    setIsRenaming(false);
    notify({ message: CHANGES_SAVED });
  }

  return (
    <Hoja title={current.name} onClose={onClose}>
      {isRenaming ? (
        <FormularioNombreComida
          initialName={current.name}
          submitLabel={SAVE_NAME}
          onSubmit={saveName}
        >
          <div className="mt-2 flex justify-center">
            <button type="button" className={textButton} onClick={() => setIsRenaming(false)}>
              {CANCEL}
            </button>
          </div>
        </FormularioNombreComida>
      ) : (
        <RegistrarComida
          savedMeal={current}
          date={date}
          initialMeal={meal}
          onRename={() => setIsRenaming(true)}
          onClose={onClose}
        />
      )}
    </Hoja>
  );
}

type RegistrarProps = {
  savedMeal: SavedMeal;
  date: string;
  initialMeal?: Meal;
  onRename: () => void;
  onClose: () => void;
};

function RegistrarComida({ savedMeal, date, initialMeal, onRename, onClose }: RegistrarProps) {
  const today = useToday();
  const notify = useNotify();
  const [meal, setMeal] = useState(() => initialMeal ?? suggestedMeal());
  const [isDeleting, setIsDeleting] = useState(false);
  const log = useLogSavedMeal(savedMeal.id, date);
  const { remove, restore } = useSavedMealChanges();
  const canLog = isLoggable(savedMeal);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    log.mutate(meal, {
      onSuccess: ({ skipped }) => {
        const added = addedToMeal(meal);
        notify({
          message:
            skipped.length > 0
              ? `${added}. ${skippedFoods(skipped.map(({ food_name }) => food_name))}`
              : added,
          action: { label: date === today ? GO_TO_TODAY : GO_TO_DAY, to: dayPath(date, today) },
        });
        onClose();
      },
    });
  }

  function undoDelete() {
    restore(savedMeal.id).then(
      () => notify({ message: SAVED_MEAL_RESTORED }),
      (error: Error) =>
        notify({ isError: true, message: `${SAVED_MEAL_NOT_RESTORED} ${error.message}` }),
    );
  }

  function handleDelete() {
    setIsDeleting(true);
    remove(savedMeal.id).then(
      () => {
        notify({ message: SAVED_MEAL_DELETED, action: { label: UNDO, onPress: undoDelete } });
        onClose();
      },
      (error: Error) => {
        setIsDeleting(false);
        notify({ isError: true, message: `${SAVED_MEAL_NOT_DELETED} ${error.message}` });
      },
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-3">
      <ul className="border-t border-line">
        {savedMeal.items.map((item, position) => (
          // The same food can be twice; the order never changes while the sheet is open.
          <FilaItem key={position} item={item} />
        ))}
      </ul>
      <output className="mt-3 block">
        <LineaCarta
          className="headline text-lg"
          label={MEAL_TOTAL}
          value={`${formatKcalNumber(savedMeal.totals.kcal)} kcal`}
        />
        <span className="mt-1 block text-sm text-ink-soft">{macrosText(savedMeal.totals)}</span>
      </output>
      <div className="mt-4">
        <CampoSeleccion
          label={MEAL}
          options={MEAL_OPTIONS}
          value={meal}
          onChange={(event) => setMeal(event.target.value as Meal)}
        />
      </div>
      {!canLog && <MensajeError>{NOTHING_AVAILABLE}</MensajeError>}
      {log.isError && (
        <div role="alert">
          <MensajeError>{log.error.message}</MensajeError>
        </div>
      )}
      <button
        type="submit"
        disabled={!canLog || log.isPending || isDeleting}
        className={`${primaryButton} mt-5 min-h-12 w-full`}
      >
        {log.isPending ? ADDING : addToMeal(meal)}
      </button>
      <div className="mt-2 flex flex-wrap justify-center gap-x-5">
        <button type="button" className={textButton} onClick={onRename}>
          {RENAME}
        </button>
        <button type="button" className={textButton} onClick={handleDelete} disabled={isDeleting}>
          {DELETE_SAVED_MEAL}
        </button>
      </div>
    </form>
  );
}

type FilaItemProps = {
  item: SavedMealItem;
};

function FilaItem({ item }: FilaItemProps) {
  return (
    <li className="border-b border-line py-2.5">
      <LineaCarta
        label={
          <>
            <span className={item.available ? 'text-ink' : 'text-ink-soft line-through'}>
              {item.food_name}
            </span>{' '}
            <span className="text-ink-soft">{entryQuantity(item)}</span>
          </>
        }
        value={item.available ? formatKcal(item.kcal) : <span aria-hidden="true">—</span>}
      />
      {!item.available && <p className="text-sm font-semibold text-ink-soft">{UNAVAILABLE}</p>}
    </li>
  );
}
