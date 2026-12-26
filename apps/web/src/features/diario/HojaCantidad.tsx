import { type FormEvent, type ReactNode, useRef, useState } from 'react';

import { primaryButton } from '../../components/buttonStyles';
import { CampoSeleccion } from '../../components/CampoSeleccion';
import { Hoja } from '../../components/Hoja';
import { type Meal, MEALS } from './meals';
import { PanelNutrientes } from './PanelNutrientes';
import {
  type Amount,
  amountInGrams,
  type AmountUnit,
  convertAmount,
  nutrientsFor,
  parseAmount,
  type Portion,
} from './quantity';
import { SelectorCantidad } from './SelectorCantidad';
import { MEAL, servingSize } from './texts';

const MEAL_OPTIONS = MEALS.map(({ meal, name }) => ({ value: meal, label: name }));

type Props = {
  portion: Portion;
  initialUnit: AmountUnit;
  initialText: string;
  initialMeal: Meal;
  submitLabel: (meal: Meal) => string;
  onSubmit: (meal: Meal, amount: Amount) => void;
  onClose: () => void;
  /** Under the serving size: links about the food and its favorite button. */
  actions?: ReactNode;
  /** Takes the place of the serving size, for a food with more than one serving. */
  servingPicker?: ReactNode;
  /** Below the main button. */
  secondaryAction?: ReactNode;
};

export function HojaCantidad({
  portion,
  initialUnit,
  initialText,
  initialMeal,
  submitLabel,
  onSubmit,
  onClose,
  actions,
  servingPicker,
  secondaryAction,
}: Props) {
  const [unit, setUnit] = useState(initialUnit);
  const [text, setText] = useState(initialText);
  const [meal, setMeal] = useState(initialMeal);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { servingG, servingLabel } = portion;
  const { amount, error } = parseAmount(unit, text, servingG);

  function changeUnit(nextUnit: AmountUnit) {
    setUnit(nextUnit);
    if (amount) {
      setText(convertAmount(amount, nextUnit, servingG));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amount) {
      onSubmit(meal, amount);
    } else {
      setIsSubmitted(true);
      inputRef.current?.focus();
    }
  }

  return (
    <Hoja title={portion.name} onClose={onClose}>
      {!servingPicker && <p className="text-ink-soft">{servingSize(servingLabel, servingG)}</p>}
      {actions && <div className="flex flex-wrap items-center gap-x-5">{actions}</div>}
      <form noValidate onSubmit={handleSubmit} className="mt-3">
        {servingPicker && <div className="mb-4">{servingPicker}</div>}
        <SelectorCantidad
          unit={unit}
          text={text}
          // An empty field is someone about to type, until they try to save it.
          error={text.trim() || isSubmitted ? error : undefined}
          inputRef={inputRef}
          onChangeUnit={changeUnit}
          onChangeText={setText}
        />
        <PanelNutrientes
          nutrients={amount && nutrientsFor(portion, amountInGrams(amount, servingG))}
        />
        <div className="mt-4">
          <CampoSeleccion
            label={MEAL}
            options={MEAL_OPTIONS}
            value={meal}
            onChange={(event) => setMeal(event.target.value as Meal)}
          />
        </div>
        <button type="submit" className={`${primaryButton} mt-5 min-h-12 w-full`}>
          {submitLabel(meal)}
        </button>
        {secondaryAction}
      </form>
    </Hoja>
  );
}
