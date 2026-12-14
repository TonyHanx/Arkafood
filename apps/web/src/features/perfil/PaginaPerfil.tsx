import { useState } from 'react';

import { useMe } from '../../lib/session';
import { BotonCerrarSesion } from '../acceso/BotonCerrarSesion';
import { SeccionDatos } from './SeccionDatos';
import { SeccionMetas } from './SeccionMetas';

/** One notice at a time: a new action replaces the message of the other section. */
type Notice = { section: 'targets' | 'data'; message?: string };

export function PaginaPerfil() {
  const { user, profile, current_targets: targets } = useMe();
  const [notice, setNotice] = useState<Notice>();

  return (
    <div className="max-w-5xl">
      <title>Perfil · ArkaFood</title>
      <h1 className="headline text-2xl">Perfil</h1>
      <p className="mt-2 break-words">
        <span className="font-semibold">{user.display_name}</span>
        <span className="block text-ink-soft">{user.email}</span>
      </p>
      <div className="mt-8 grid gap-12 lg:grid-cols-2 lg:gap-16">
        {targets && (
          <SeccionMetas
            targets={targets}
            notice={notice?.section === 'targets' ? notice.message : undefined}
            onNotice={(message) => setNotice({ section: 'targets', message })}
          />
        )}
        {profile && (
          <SeccionDatos
            profile={profile}
            hasCustomTargets={targets?.is_custom ?? false}
            notice={notice?.section === 'data' ? notice.message : undefined}
            onNotice={(message) => setNotice({ section: 'data', message })}
          />
        )}
      </div>
      <div className="mt-12 border-t border-line pt-6">
        <BotonCerrarSesion />
      </div>
    </div>
  );
}
