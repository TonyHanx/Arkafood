import type { ComponentType } from 'react';

import { CampoActividad } from '../perfil/CampoActividad';
import { CampoPeso } from '../perfil/CampoPeso';
import { CamposBasicos } from '../perfil/CamposBasicos';
import { CamposObjetivo } from '../perfil/CamposObjetivo';
import { type ProfileFieldName, profileSchema } from '../perfil/profileForm';

type Step = {
  title: string;
  intro: string;
  fields: ProfileFieldName[];
  Campos: ComponentType;
};

export const STEPS: readonly Step[] = [
  {
    title: 'Te damos la bienvenida',
    intro: 'Con unos pocos datos calculamos tus metas de kcal y macros.',
    fields: ['sex', 'birth_date', 'height_cm'],
    Campos: CamposBasicos,
  },
  {
    title: '¿Cuánto pesas hoy?',
    intro: 'Tu meta de proteína depende de tu peso. Podrás actualizarlo cuando cambie.',
    fields: ['weight_kg'],
    Campos: CampoPeso,
  },
  {
    title: '¿Cuánto ejercicio haces?',
    intro: 'Así estimamos cuánta energía gastas en un día.',
    fields: ['activity_level'],
    Campos: CampoActividad,
  },
  {
    title: '¿Cuál es tu objetivo?',
    intro: 'Define cuántas kcal sumamos o restamos a lo que gastas.',
    fields: ['goal', 'goal_rate_kg_week', 'protein_g_per_kg'],
    Campos: CamposObjetivo,
  },
];

/** The first step with something missing, or the summary when the answers are complete. */
export function furthestStep(answers: unknown): number {
  const result = profileSchema.safeParse(answers);
  if (result.success) {
    return STEPS.length + 1;
  }
  const invalidFields = new Set(result.error.issues.map(({ path }) => path[0]));
  const index = STEPS.findIndex(({ fields }) => fields.some((name) => invalidFields.has(name)));
  return index === -1 ? STEPS.length : index + 1;
}
