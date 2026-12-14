import { useRef, useState } from 'react';

import { secondaryButton } from '../../components/buttonStyles';
import { formatLongDate } from '../../lib/dates';
import { formatHeight, formatPercent, formatWeight } from '../../lib/format';
import type { Profile } from './api';
import { FormularioDatos } from './FormularioDatos';
import { SeccionPerfil } from './SeccionPerfil';
import { ACTIVITY_LABELS, goalSummary, proteinSummary, SEX_LABELS } from './texts';

function describeProfile(profile: Profile): [label: string, value: string][] {
  return [
    ['Sexo para el cálculo', SEX_LABELS[profile.sex]],
    ['Fecha de nacimiento', formatLongDate(profile.birth_date)],
    ['Talla', formatHeight(profile.height_cm)],
    ['Peso', profile.weight_kg === null ? 'Sin registrar' : formatWeight(profile.weight_kg)],
    ['Actividad', ACTIVITY_LABELS[profile.activity_level]],
    ['Objetivo', goalSummary(profile)],
    ['Proteína', proteinSummary(profile.protein_g_per_kg)],
    ['Grasa', `${formatPercent(profile.fat_pct)} de tus kcal`],
  ];
}

type Props = {
  profile: Profile;
  hasCustomTargets: boolean;
  notice?: string;
  onNotice: (message?: string) => void;
};

export function SeccionDatos({ profile, hasCustomTargets, notice, onNotice }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [isEditing, setIsEditing] = useState(false);

  function showForm(isOpen: boolean, message?: string) {
    setIsEditing(isOpen);
    onNotice(message);
    headingRef.current?.focus();
  }

  return (
    <SeccionPerfil title="Tus datos" headingRef={headingRef} notice={notice}>
      {isEditing ? (
        <FormularioDatos
          profile={profile}
          onSaved={() =>
            showForm(
              false,
              hasCustomTargets
                ? 'Cambios guardados. Tus metas personalizadas siguen igual.'
                : 'Cambios guardados.',
            )
          }
          onCancel={() => showForm(false)}
        />
      ) : (
        <>
          <dl className="mt-3">
            {describeProfile(profile).map(([label, value]) => (
              <div key={label} className="flex flex-wrap gap-x-4 border-b border-line py-2.5">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="ml-auto text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            className={`${secondaryButton} mt-5`}
            onClick={() => showForm(true)}
          >
            Editar datos
          </button>
        </>
      )}
    </SeccionPerfil>
  );
}
