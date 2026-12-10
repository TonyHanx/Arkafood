import { Link } from 'react-router';

import { primaryButton } from '../components/buttonStyles';

export function PaginaNoEncontrada() {
  return (
    <>
      <title>Página no encontrada · ArkaFood</title>
      <h1 className="headline text-2xl">No encontramos esta página</h1>
      <p className="mt-2 text-ink-soft">Revisa la dirección o vuelve a tu día.</p>
      <Link to="/" className={`${primaryButton} mt-6`}>
        Ir a hoy
      </Link>
    </>
  );
}
