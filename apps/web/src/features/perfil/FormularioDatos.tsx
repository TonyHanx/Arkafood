import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';

import { primaryButton, secondaryButton } from '../../components/buttonStyles';
import { MensajeError } from '../../components/MensajeError';
import { showApiError } from '../../lib/formErrors';
import { type Profile, useSaveProfile } from './api';
import { CampoActividad } from './CampoActividad';
import { CampoGrasa } from './CampoGrasa';
import { CampoPeso } from './CampoPeso';
import { CamposBasicos } from './CamposBasicos';
import { CamposObjetivo } from './CamposObjetivo';
import {
  type ProfileFormInput,
  type ProfileFormOutput,
  profileSchema,
  toFormValues,
} from './profileForm';

type Props = {
  profile: Profile;
  onSaved: () => void;
  onCancel: () => void;
};

export function FormularioDatos({ profile, onSaved, onCancel }: Props) {
  const saveProfile = useSaveProfile();
  const form = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
    resolver: zodResolver(profileSchema),
    defaultValues: toFormValues(profile),
  });
  const rootError = form.formState.errors.root?.message;

  const submit = form.handleSubmit(({ weight_kg, ...data }) => {
    // The API records a sent weight as today's, so an untouched one stays out.
    const newWeight = weight_kg === profile.weight_kg ? undefined : weight_kg;
    saveProfile.mutate(
      { ...data, weight_kg: newWeight },
      { onSuccess: onSaved, onError: (error) => showApiError(form, error) },
    );
  });

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-5 grid gap-6">
        <CamposBasicos />
        <CampoPeso />
        <CampoActividad />
        <CamposObjetivo />
        <CampoGrasa />
        {rootError && (
          <div role="alert">
            <MensajeError>{rootError}</MensajeError>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={primaryButton} disabled={saveProfile.isPending}>
            {saveProfile.isPending ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <button type="button" className={secondaryButton} onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
