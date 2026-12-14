import { useRef, useState } from 'react';

import { secondaryButton, textButton } from '../../components/buttonStyles';
import { MensajeError } from '../../components/MensajeError';
import { type Targets, useResetTargets } from './api';
import { FormularioMetas } from './FormularioMetas';
import { ListaMetas } from './ListaMetas';
import { SeccionPerfil } from './SeccionPerfil';
import { FLOOR_APPLIED } from './texts';

type Props = {
  targets: Targets;
  notice?: string;
  onNotice: (message?: string) => void;
};

export function SeccionMetas({ targets, notice, onNotice }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const resetTargets = useResetTargets();

  function showForm(isOpen: boolean, message?: string) {
    setIsEditing(isOpen);
    onNotice(message);
    headingRef.current?.focus();
  }

  function handleReset() {
    resetTargets.mutate(undefined, {
      onSuccess: () => showForm(false, 'Volviste a las metas sugeridas.'),
    });
  }

  return (
    <SeccionPerfil title="Tus metas" headingRef={headingRef} notice={notice}>
      {isEditing ? (
        <FormularioMetas
          targets={targets}
          onSaved={() => showForm(false, 'Metas guardadas.')}
          onCancel={() => showForm(false)}
        />
      ) : (
        <>
          <p className="mt-1 mb-4 text-ink-soft">
            {targets.is_custom
              ? 'Las personalizaste: no cambian aunque edites tus datos.'
              : 'Calculadas con tus datos.'}
          </p>
          <ListaMetas
            targets={targets}
            kcalExplanation={targets.floor_applied ? FLOOR_APPLIED : undefined}
          />
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <button type="button" className={secondaryButton} onClick={() => showForm(true)}>
              Editar metas
            </button>
            {targets.is_custom && (
              <button
                type="button"
                className={textButton}
                disabled={resetTargets.isPending}
                onClick={handleReset}
              >
                Volver a las metas sugeridas
              </button>
            )}
          </div>
          {resetTargets.isError && (
            <div role="alert">
              <MensajeError>{resetTargets.error.message}</MensajeError>
            </div>
          )}
        </>
      )}
    </SeccionPerfil>
  );
}
