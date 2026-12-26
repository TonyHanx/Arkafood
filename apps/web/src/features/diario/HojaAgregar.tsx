import { type ReactNode, useState } from 'react';

import { CampoSeleccion } from '../../components/CampoSeleccion';
import { formatGrams } from '../../lib/format';
import type { FoodSummary, LastAmount } from '../alimentos/api';
import { BotonFavorito } from '../alimentos/BotonFavorito';
import { servingOption } from '../alimentos/texts';
import { HojaCantidad } from './HojaCantidad';
import { type Meal, suggestedMeal } from './meals';
import { type Amount, foodPortion, lastAmountChoice } from './quantity';
import { addToMeal, SERVING } from './texts';
import { useDiaryActions } from './useDiaryActions';

const TYPICAL_SERVING = 'typical';

type Props = {
  food: FoodSummary;
  date: string;
  /** The meal it was opened for; without one, the hour suggests it. */
  meal?: Meal;
  /** From Recientes: the sheet opens with that amount. */
  lastAmount?: LastAmount;
  onClose: () => void;
  /** From the search: "Ver detalle" and, for a food of yours, "Editar". */
  links?: ReactNode;
};

export function HojaAgregar({ food, date, meal, lastAmount, onClose, links }: Props) {
  const { addEntry } = useDiaryActions(date);
  const [initialMeal] = useState(() => meal ?? suggestedMeal());
  const [initial] = useState(() => lastAmountChoice(food, lastAmount));
  const [serving, setServing] = useState(initial.serving);
  const servings = food.extra_servings;

  function handleSubmit(chosenMeal: Meal, amount: Amount) {
    addEntry(food, chosenMeal, amount, serving);
    onClose();
  }

  return (
    <HojaCantidad
      portion={foodPortion(food, serving)}
      initialUnit={initial.unit}
      initialText={initial.text}
      initialMeal={initialMeal}
      submitLabel={addToMeal}
      onSubmit={handleSubmit}
      onClose={onClose}
      actions={
        <>
          {links}
          <BotonFavorito foodId={food.id} isFavorite={food.is_favorite} className="-mx-2 ml-auto" />
        </>
      }
      servingPicker={
        servings.length > 0 && (
          <CampoSeleccion
            label={SERVING}
            value={serving?.id ?? TYPICAL_SERVING}
            onChange={(event) => setServing(servings.find(({ id }) => id === event.target.value))}
            options={[
              {
                value: TYPICAL_SERVING,
                label: servingOption(food.serving_label, formatGrams(food.serving_g)),
              },
              ...servings.map(({ id, label, grams }) => ({
                value: id,
                label: servingOption(label, formatGrams(grams)),
              })),
            ]}
          />
        )
      }
    />
  );
}
