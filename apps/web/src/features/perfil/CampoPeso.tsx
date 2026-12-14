import { CampoTexto } from '../../components/CampoTexto';
import { useProfileField } from './profileForm';

export function CampoPeso() {
  return (
    <CampoTexto
      label="Peso de hoy"
      hint="Puedes usar decimales, como 72.5."
      unit="kg"
      inputMode="decimal"
      autoComplete="off"
      {...useProfileField('weight_kg')}
    />
  );
}
