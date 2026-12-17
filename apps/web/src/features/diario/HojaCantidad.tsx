import { type FormEvent, type ReactNode, useRef, useState } from 'react';

import { primaryButton } from '../../components/buttonStyles';
import { CampoSeleccion } from '../../components/CampoSeleccion';
import { Hoja } from '../../components/Hoja';
import { formatKcalNumber } from '../../lib/format';
import { type Meal, MEALS } from './meals';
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
import { macrosText, MEAL, servingSize } from './texts';

const MEAL_OPTIONS = MEALS.map(({ meal, name }) => ({ value: meal, label: name }));

type Props = {
  portion: Portion;
  initialUnit: AmountUnit;
  initialText: string;
  initialMeal: Meal;
  submitLabel: (meal: Meal) => string;
  onSubmit: (meal: Meal, amount: Amount) => void;
  onClose: () => void;
  /** Next to the serving size. */
  link?: ReactNode;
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
  link,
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
      <div className="flex min-h-8 flex-wrap items-center gap-x-4 text-ink-soft">
        {!servingPicker && <p>{servingSize(servingLabel, servingG)}</p>}
        {link}
      </div>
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
        <VistaPrevia portion={portion} amount={amount} />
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

type VistaPreviaProps = {
  portion: Portion;
  amount: Amount | undefined;
};

function VistaPrevia({ portion, amount }: VistaPreviaProps) {
  const nutrients = amount && nutrientsFor(portion, amountInGrams(amount, portion.servingG));

  return (
    <output className="mt-4 block border-y border-line py-3">
      <span className="headline block text-2xl leading-none">
        {nutrients ? formatKcalNumber(nutrients.kcal) : '—'}
        <span className="ml-1.5 text-lg">kcal</span>
      </span>
      <span className="mt-1.5 block min-h-6 text-sm text-ink-soft">
        {nutrients && macrosText(nutrients)}
      </span>
    </output>
  );
}
