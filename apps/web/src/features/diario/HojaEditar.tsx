import { textButton } from '../../components/buttonStyles';
import type { Placement } from './dayEntries';
import { HojaCantidad } from './HojaCantidad';
import type { Meal } from './meals';
import { type Amount, entryPortion } from './quantity';
import { DELETE_ENTRY, SAVE_CHANGES } from './texts';
import { useDiaryActions } from './useDiaryActions';

type Props = {
  placement: Placement;
  date: string;
  /** Gets the meal where the entry is now, or where it was if it was deleted. */
  onDone: (meal: Meal) => void;
  onClose: () => void;
};

export function HojaEditar({ placement, date, onDone, onClose }: Props) {
  const { updateEntry, deleteEntry } = useDiaryActions(date);
  const { entry, meal: currentMeal } = placement;
  const { servings, quantity_g } = entry;

  function isSameAmount(amount: Amount): boolean {
    return 'servings' in amount
      ? amount.servings === servings
      : servings === null && amount.quantity_g === quantity_g;
  }

  function handleSubmit(meal: Meal, amount: Amount) {
    updateEntry(placement, meal, isSameAmount(amount) ? undefined : amount);
    onDone(meal);
  }

  function handleDelete() {
    deleteEntry(placement);
    onDone(currentMeal);
  }

  return (
    <HojaCantidad
      portion={entryPortion(entry)}
      initialUnit={servings === null ? 'grams' : 'servings'}
      initialText={String(servings ?? quantity_g)}
      initialMeal={currentMeal}
      submitLabel={() => SAVE_CHANGES}
      onSubmit={handleSubmit}
      onClose={onClose}
      secondaryAction={
        <div className="mt-2 flex justify-center">
          <button type="button" onClick={handleDelete} className={textButton}>
            {DELETE_ENTRY}
          </button>
        </div>
      }
    />
  );
}
