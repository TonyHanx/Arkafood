import { CampoTexto } from '../../components/CampoTexto';
import { GrupoOpciones } from '../../components/GrupoOpciones';
import { todayInLima } from '../../lib/dates';
import { useProfileField } from './profileForm';
import { SEX_OPTIONS } from './texts';

export function CamposBasicos() {
  return (
    <>
      <GrupoOpciones
        legend="Sexo para el cálculo"
        hint="Solo se usa en la fórmula que estima tu gasto de energía."
        options={SEX_OPTIONS}
        inline
        {...useProfileField('sex')}
      />
      <CampoTexto
        label="Fecha de nacimiento"
        type="date"
        autoComplete="bday"
        max={todayInLima()}
        {...useProfileField('birth_date')}
      />
      <CampoTexto
        label="Talla"
        unit="cm"
        inputMode="decimal"
        autoComplete="off"
        {...useProfileField('height_cm')}
      />
    </>
  );
}
