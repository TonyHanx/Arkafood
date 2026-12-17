import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useId, useState } from 'react';
import { FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';

import { primaryButton, secondaryButton } from '../../components/buttonStyles';
import { CampoSeleccion } from '../../components/CampoSeleccion';
import { CampoTexto } from '../../components/CampoTexto';
import { GrupoOpciones } from '../../components/GrupoOpciones';
import { IconoAlerta } from '../../components/iconos';
import { MensajeError } from '../../components/MensajeError';
import { formatGrams, formatKcal } from '../../lib/format';
import { parseNumber } from '../../lib/numberField';
import { type FoodDetail, useFoodCategories, useSaveFood } from './api';
import { CamposPorciones } from './CamposPorciones';
import {
  expectedKcal,
  type FoodFieldName,
  type FoodFormInput,
  type FoodFormOutput,
  foodSchema,
  labelPreview,
  MACROS_ERROR,
  showFoodErrors,
  toFoodInput,
  useFoodField,
} from './foodForm';
import {
  ALCOHOL,
  ANIMAL_PERCENT,
  ANIMAL_PERCENT_HINT,
  CARBS,
  CATEGORY,
  CHOOSE_CATEGORY,
  ENERGY,
  expectedKcalText,
  FAT,
  FIBER,
  LABEL_VALUES,
  NAME,
  NUTRIENTS_TITLE,
  PER_100_G,
  PER_SERVING,
  PROTEIN,
  PROTEIN_SOURCE,
  PROTEIN_SOURCE_OPTIONS,
  SAVE_ANYWAY,
  SAVE_FOOD,
  SAVING,
  SERVING_GRAMS,
  SERVING_LABEL,
  SERVING_LABEL_HINT,
  SERVING_TITLE,
  servingOption,
} from './texts';
import { VistaPreviaAlimento } from './VistaPreviaAlimento';

const NUTRIENT_FIELDS = [
  { name: 'kcal', label: ENERGY, unit: 'kcal' },
  { name: 'protein_g', label: PROTEIN, unit: 'g' },
  { name: 'carbs_g', label: CARBS, unit: 'g' },
  { name: 'fat_g', label: FAT, unit: 'g' },
  { name: 'fiber_g', label: FIBER, unit: 'g' },
  { name: 'alcohol_g', label: ALCOHOL, unit: 'g' },
] as const;

type Props = {
  defaultValues: FoodFormInput;
  /** Only when editing: the food that is replaced. */
  foodId?: string;
  onSaved: (food: FoodDetail) => void;
  /** The way out without saving, next to the main button. */
  cancel: ReactNode;
};

export function FormularioAlimento({ defaultValues, foodId, onSaved, cancel }: Props) {
  const form = useForm<FoodFormInput, unknown, FoodFormOutput>({
    resolver: zodResolver(foodSchema),
    defaultValues,
  });
  const saveFood = useSaveFood(foodId);
  const values = useWatch({ control: form.control }) as FoodFormInput;
  const preview = labelPreview(values);
  // The person confirms the kcal of one label: changing any value asks again.
  const labelKey = JSON.stringify(NUTRIENT_FIELDS.map(({ name }) => values[name]));
  const [mismatch, setMismatch] = useState<{ labelKey: string; message: string }>();
  const showsMismatch = mismatch?.labelKey === labelKey;
  const { errors } = form.formState;

  function submit(confirmKcalMismatch: boolean) {
    return form.handleSubmit((output) => {
      saveFood.mutate(toFoodInput(output, confirmKcalMismatch), {
        onSuccess: onSaved,
        onError: (error) =>
          showFoodErrors(form, error, (message) => setMismatch({ labelKey, message })),
      });
    });
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={(event) => void submit(false)(event)}
        className="mt-6 lg:grid lg:grid-cols-[minmax(0,36rem)_20rem] lg:items-start lg:gap-x-16"
      >
        <div className="grid gap-10">
          <CamposGenerales />
          <CamposPorcionTipica />
          <CamposNutrientes macrosError={errors.root?.macros?.message} />
          <CamposPorciones />
        </div>
        <div className="mt-10 lg:sticky lg:top-6 lg:mt-0">
          <VistaPreviaAlimento name={values.name} preview={preview} />
          {showsMismatch && (
            <div role="alert" className="mt-6 rounded-xl border-2 border-ink bg-surface p-4">
              <p className="flex gap-2 font-semibold">
                <IconoAlerta className="mt-0.5 size-5 shrink-0" />
                {mismatch.message}
              </p>
              {preview && (
                <p className="mt-1 text-ink-soft">
                  {expectedKcalText(
                    formatKcal(
                      expectedKcal(
                        values.nutrients_per === '100g' ? preview.per100g : preview.perServing,
                      ),
                    ),
                    values.nutrients_per === '100g',
                  )}
                </p>
              )}
              <button
                type="button"
                className={`${secondaryButton} mt-4 w-full`}
                disabled={saveFood.isPending}
                onClick={() => void submit(true)()}
              >
                {SAVE_ANYWAY}
              </button>
            </div>
          )}
          {errors.root?.message && (
            <div role="alert" className="mt-4">
              <MensajeError>{errors.root.message}</MensajeError>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              className={`${primaryButton} flex-1`}
              disabled={saveFood.isPending}
            >
              {saveFood.isPending ? SAVING : SAVE_FOOD}
            </button>
            {cancel}
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

function CamposGenerales() {
  const categories = useFoodCategories();
  const name = useFoodField('name');
  const category = useFoodField('category_id');

  return (
    <div className="grid gap-5">
      <CampoTexto label={NAME} autoComplete="off" maxLength={80} {...name} />
      <CampoSeleccion
        label={CATEGORY}
        options={[
          { value: '', label: CHOOSE_CATEGORY },
          ...(categories.data ?? []).map(({ id, name: categoryName }) => ({
            value: id,
            label: categoryName,
          })),
        ]}
        {...category}
      />
    </div>
  );
}

function CamposPorcionTipica() {
  const titleId = useId();
  const label = useFoodField('serving_label');
  const grams = useFoodField('serving_g');

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="headline text-xl">
        {SERVING_TITLE}
      </h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_8rem] items-start gap-3">
        <CampoTexto
          label={SERVING_LABEL}
          hint={SERVING_LABEL_HINT}
          autoComplete="off"
          maxLength={40}
          {...label}
        />
        <CampoTexto
          label={SERVING_GRAMS}
          unit="g"
          inputMode="decimal"
          autoComplete="off"
          {...grams}
        />
      </div>
    </section>
  );
}

type NutrientesProps = {
  macrosError: string | undefined;
};

function CamposNutrientes({ macrosError }: NutrientesProps) {
  const titleId = useId();
  const macrosErrorId = useId();
  const { control, clearErrors } = useFormContext<FoodFormInput>();
  const servingG = parseNumber(useWatch({ control, name: 'serving_g' }));
  const proteinSource = useWatch({ control, name: 'protein_source' });
  const nutrientsPer = useFoodField('nutrients_per');
  const source = useFoodField('protein_source');
  const animalPercent = useFoodField('animal_pct');
  const clearMacrosError = () => clearErrors(MACROS_ERROR);

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="headline text-xl">
        {NUTRIENTS_TITLE}
      </h2>
      <div className="mt-3">
        <GrupoOpciones
          legend={LABEL_VALUES}
          inline
          options={[
            {
              value: 'serving',
              label: servingG > 0 ? servingOption(PER_SERVING, formatGrams(servingG)) : PER_SERVING,
            },
            { value: '100g', label: PER_100_G },
          ]}
          {...nutrientsPer}
        />
      </div>
      <div
        role="group"
        aria-label={NUTRIENTS_TITLE}
        aria-describedby={macrosError ? macrosErrorId : undefined}
        className="mt-5 grid gap-5 sm:grid-cols-2"
      >
        {NUTRIENT_FIELDS.map((field) => (
          <CampoNutriente key={field.name} {...field} onChange={clearMacrosError} />
        ))}
      </div>
      {macrosError && (
        <div role="alert">
          <MensajeError id={macrosErrorId}>{macrosError}</MensajeError>
        </div>
      )}
      <div className="mt-6">
        <GrupoOpciones
          legend={PROTEIN_SOURCE}
          options={PROTEIN_SOURCE_OPTIONS}
          inline
          {...source}
        />
      </div>
      {proteinSource === 'mixta' && (
        <div className="mt-5 max-w-60">
          <CampoTexto
            label={ANIMAL_PERCENT}
            hint={ANIMAL_PERCENT_HINT}
            unit="%"
            inputMode="numeric"
            autoComplete="off"
            {...animalPercent}
          />
        </div>
      )}
    </section>
  );
}

type NutrienteProps = {
  name: FoodFieldName;
  label: string;
  unit: string;
  onChange: () => void;
};

function CampoNutriente({ name, label, unit, onChange }: NutrienteProps) {
  const field = useFoodField(name, onChange);

  return <CampoTexto label={label} unit={unit} inputMode="decimal" autoComplete="off" {...field} />;
}
