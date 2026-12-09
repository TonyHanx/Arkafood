import { Link } from 'react-router';

export function PaginaNoEncontrada() {
  return (
    <>
      <title>Página no encontrada · ArkaFood</title>
      <h1 className="headline text-2xl">No encontramos esta página</h1>
      <p className="mt-2 text-ink-soft">Revisa la dirección o vuelve a tu día.</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-on-primary"
      >
        Ir a hoy
      </Link>
    </>
  );
}
