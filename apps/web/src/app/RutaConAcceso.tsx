import { Navigate, Outlet } from 'react-router';

import { EstadoError } from '../components/EstadoError';
import { type Session, useSession } from '../lib/session';
import { useDelayedFlag } from '../lib/useDelayedFlag';

/** guest: no session; newcomer: signed in without a profile; member: ready to use the app. */
type Access = 'guest' | 'newcomer' | 'member';

const HOME: Record<Access, string> = { guest: '/login', newcomer: '/bienvenida', member: '/' };
const LOADING_DELAY_MS = 300;

function accessOf(session: Session): Access {
  if (session.status !== 'active') {
    return 'guest';
  }
  return session.me.onboarding_completed ? 'member' : 'newcomer';
}

type Props = {
  access: Access;
};

/** Shows its routes to one kind of visitor and sends the others to the screen they need. */
export function RutaConAcceso({ access }: Props) {
  const session = useSession();
  const isSlow = useDelayedFlag(session.isPending, LOADING_DELAY_MS);

  if (session.data) {
    const visitor = accessOf(session.data);
    return visitor === access ? <Outlet /> : <Navigate to={HOME[visitor]} replace />;
  }
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <p className="headline pb-8 text-xl text-primary">ArkaFood</p>
      {session.isError ? (
        <EstadoError
          message={session.error.message}
          onRetry={() => void session.refetch()}
          isRetrying={session.isFetching}
        />
      ) : (
        <p role="status" className="text-ink-soft">
          {isSlow && 'Cargando…'}
        </p>
      )}
    </main>
  );
}
