import { secondaryButton } from '../../components/buttonStyles';
import { MensajeError } from '../../components/MensajeError';
import { useLogout } from './api';

export function BotonCerrarSesion() {
  const logout = useLogout();

  return (
    <div>
      <button
        type="button"
        className={secondaryButton}
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Cerrar sesión
      </button>
      {logout.isError && (
        <div role="alert">
          <MensajeError>{logout.error.message}</MensajeError>
        </div>
      )}
    </div>
  );
}
