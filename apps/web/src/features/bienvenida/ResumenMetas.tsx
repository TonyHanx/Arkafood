import type { ReactNode } from 'react';

import { primaryButton } from '../../components/buttonStyles';
import { EstadoError } from '../../components/EstadoError';
import { MensajeError } from '../../components/MensajeError';
import { useSaveProfile, useTargetsPreview } from '../perfil/api';
import { ListaMetas } from '../perfil/ListaMetas';
import type { ProfileFormOutput } from '../perfil/profileForm';
import { explainKcal, explainMacros, INCONSISTENT_TARGETS } from '../perfil/texts';

type Props = {
  answers: ProfileFormOutput;
  backButton: ReactNode;
};

export function ResumenMetas({ answers, backButton }: Props) {
  const preview = useTargetsPreview(answers);
  const saveProfile = useSaveProfile();

  if (preview.isError) {
    return (
      <>
        <EstadoError
          message={preview.error.message}
          onRetry={() => void preview.refetch()}
          isRetrying={preview.isFetching}
        />
        {backButton}
      </>
    );
  }
  if (!preview.data) {
    return (
      <p role="status" className="mt-6 text-ink-soft">
        Calculando tus metas…
      </p>
    );
  }
  return (
    <div className="mt-6">
      <ListaMetas
        targets={preview.data}
        kcalExplanation={explainKcal(preview.data, answers)}
        explanations={explainMacros(preview.data, answers)}
      />
      {preview.data.warning && <MensajeError>{INCONSISTENT_TARGETS}</MensajeError>}
      <p className="mt-6">Puedes cambiarlas cuando quieras en tu perfil.</p>
      {saveProfile.isError && (
        <div role="alert" className="mt-4">
          <MensajeError>{saveProfile.error.message}</MensajeError>
        </div>
      )}
      <div className="mt-6 grid gap-3">
        <button
          type="button"
          className={primaryButton}
          disabled={saveProfile.isPending}
          onClick={() => saveProfile.mutate(answers)}
        >
          {saveProfile.isPending ? 'Guardando…' : 'Empezar'}
        </button>
        {backButton}
      </div>
    </div>
  );
}
