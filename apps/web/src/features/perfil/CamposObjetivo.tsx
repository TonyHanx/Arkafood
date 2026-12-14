import { useFormContext, useWatch } from 'react-hook-form';

import { CampoTexto } from '../../components/CampoTexto';
import { GrupoOpciones } from '../../components/GrupoOpciones';
import type { Goal } from './api';
import { type ProfileFormInput, useProfileField } from './profileForm';
import { GOAL_OPTIONS, rateOptions, suggestedRate, SUGGESTED_PROTEIN } from './texts';

export function CamposObjetivo() {
  const { control, getValues, setValue, clearErrors } = useFormContext<ProfileFormInput>();
  const goal = useWatch({ control, name: 'goal' }) as Goal | undefined;

  // Each goal has its own rates and suggested protein; a protein the person chose stays.
  function handleGoalChange(value: string) {
    const newGoal = value as Goal;
    const protein = getValues('protein_g_per_kg');
    setValue('goal_rate_kg_week', suggestedRate(newGoal));
    if (!protein || (goal && protein === SUGGESTED_PROTEIN[goal])) {
      setValue('protein_g_per_kg', SUGGESTED_PROTEIN[newGoal]);
    }
    clearErrors(['goal_rate_kg_week', 'protein_g_per_kg']);
  }

  const goalField = useProfileField('goal', handleGoalChange);
  const rateField = useProfileField('goal_rate_kg_week');
  const proteinField = useProfileField('protein_g_per_kg');

  return (
    <>
      <GrupoOpciones legend="Objetivo" options={GOAL_OPTIONS} {...goalField} />
      {goal && goal !== 'maintain' && (
        <GrupoOpciones
          key={goal}
          legend={goal === 'lose' ? 'Cuánto bajar por semana' : 'Cuánto subir por semana'}
          options={rateOptions(goal)}
          inline
          {...rateField}
        />
      )}
      {goal && (
        <CampoTexto
          label="Proteína por kg de peso"
          hint={`Entre 1.2 y 2.4\u00a0g. Para tu objetivo sugerimos ${SUGGESTED_PROTEIN[goal]}\u00a0g.`}
          unit="g"
          inputMode="decimal"
          autoComplete="off"
          {...proteinField}
        />
      )}
    </>
  );
}
