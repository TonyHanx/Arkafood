import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { primaryButton, secondaryButton } from '../../components/buttonStyles';
import { CampoTexto } from '../../components/CampoTexto';
import { MensajeError } from '../../components/MensajeError';
import { showApiError } from '../../lib/formErrors';
import { numberField, parseNumber } from '../../lib/numberField';
import { type Targets, useSaveTargets } from './api';
import { macrosSumSummary } from './texts';

const macroField = numberField({ min: 0, max: 1000, decimals: 0, unit: 'g' });

const targetsSchema = z.object({
  kcal: numberField({ min: 1000, max: 6000, decimals: 0, unit: 'kcal' }),
  protein_g: macroField,
  carbs_g: macroField,
  fat_g: macroField,
});

const FIELDS = [
  { name: 'kcal', label: 'Energía', unit: 'kcal' },
  { name: 'protein_g', label: 'Proteína', unit: 'g' },
  { name: 'carbs_g', label: 'Carbohidratos', unit: 'g' },
  { name: 'fat_g', label: 'Grasa', unit: 'g' },
] as const;

type TargetsInput = z.input<typeof targetsSchema>;

/** Undefined while a field is empty or is not a number yet. */
function sumSummary(values: TargetsInput): string | undefined {
  const protein = parseNumber(values.protein_g);
  const carbs = parseNumber(values.carbs_g);
  const fat = parseNumber(values.fat_g);
  const kcal = parseNumber(values.kcal);
  const macrosKcal = protein * 4 + carbs * 4 + fat * 9;
  return Number.isNaN(macrosKcal + kcal) ? undefined : macrosSumSummary(macrosKcal, kcal);
}

type Props = {
  targets: Targets;
  onSaved: () => void;
  onCancel: () => void;
};

export function FormularioMetas({ targets, onSaved, onCancel }: Props) {
  const saveTargets = useSaveTargets();
  const form = useForm({
    resolver: zodResolver(targetsSchema),
    defaultValues: {
      kcal: String(targets.kcal),
      protein_g: String(targets.protein_g),
      carbs_g: String(targets.carbs_g),
      fat_g: String(targets.fat_g),
    },
  });
  const { errors } = form.formState;
  const values = useWatch({ control: form.control });

  const submit = form.handleSubmit((customTargets) => {
    saveTargets.mutate(customTargets, {
      onSuccess: onSaved,
      onError: (error) => showApiError(form, error),
    });
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="mt-5 grid gap-5">
      {FIELDS.map(({ name, label, unit }) => (
        <CampoTexto
          key={name}
          label={label}
          unit={unit}
          inputMode="numeric"
          autoComplete="off"
          error={errors[name]?.message}
          {...form.register(name)}
        />
      ))}
      <p className="text-ink-soft">
        {sumSummary(values as TargetsInput)} La fibra se calcula con tus kcal.
      </p>
      {errors.root?.message && (
        <div role="alert">
          <MensajeError>{errors.root.message}</MensajeError>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={primaryButton} disabled={saveTargets.isPending}>
          {saveTargets.isPending ? 'Guardando…' : 'Guardar metas'}
        </button>
        <button type="button" className={secondaryButton} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
