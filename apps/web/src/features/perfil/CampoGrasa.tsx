import { CampoTexto } from '../../components/CampoTexto';
import { useProfileField } from './profileForm';

export function CampoGrasa() {
  return (
    <CampoTexto
      label="Grasa, como parte de tus kcal"
      hint="Entre 20 y 35 %. Lo habitual es 25 %."
      unit="%"
      inputMode="decimal"
      autoComplete="off"
      {...useProfileField('fat_pct')}
    />
  );
}
