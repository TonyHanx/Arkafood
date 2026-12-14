import { GrupoOpciones } from '../../components/GrupoOpciones';
import { useProfileField } from './profileForm';
import { ACTIVITY_OPTIONS } from './texts';

export function CampoActividad() {
  return (
    <GrupoOpciones
      legend="Nivel de actividad"
      hint="Piensa en una semana normal."
      options={ACTIVITY_OPTIONS}
      {...useProfileField('activity_level')}
    />
  );
}
