import { type ReactNode, useState } from 'react';

import type { FoodSummary } from '../alimentos/api';
import { HojaCantidad } from './HojaCantidad';
import { type Meal, suggestedMeal } from './meals';
import { type Amount, foodPortion } from './quantity';
import { addToMeal } from './texts';
import { useDiaryActions } from './useDiaryActions';

type Props = {
  food: FoodSummary;
  date: string;
  /** The meal it was opened for; without one, the hour suggests it. */
  meal?: Meal;
  onClose: () => void;
  link?: ReactNode;
};

export function HojaAgregar({ food, date, meal, onClose, link }: Props) {
  const { addEntry } = useDiaryActions(date);
  const [initialMeal] = useState(() => meal ?? suggestedMeal());

  function handleSubmit(chosenMeal: Meal, amount: Amount) {
    addEntry(food, chosenMeal, amount);
    onClose();
  }

  return (
    <HojaCantidad
      portion={foodPortion(food)}
      initialUnit="servings"
      initialText="1"
      initialMeal={initialMeal}
      submitLabel={addToMeal}
      onSubmit={handleSubmit}
      onClose={onClose}
      link={link}
    />
  );
}
