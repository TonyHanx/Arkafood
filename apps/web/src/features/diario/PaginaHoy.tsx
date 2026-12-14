import { Link } from 'react-router';

import { textButton } from '../../components/buttonStyles';
import { useMe } from '../../lib/session';
import { ListaMetas } from '../perfil/ListaMetas';

export function PaginaHoy() {
  const { current_targets: targets } = useMe();

  return (
    <>
      <title>Hoy · ArkaFood</title>
      <h1 className="headline text-2xl">Hoy</h1>
      {targets && (
        <section aria-labelledby="metas-de-hoy" className="mt-6 max-w-md">
          <h2 id="metas-de-hoy" className="text-lg font-medium">
            Tus metas de hoy
          </h2>
          <ListaMetas targets={targets} />
          <Link to="/perfil" className={`${textButton} mt-5`}>
            Ajustar metas
          </Link>
        </section>
      )}
    </>
  );
}
