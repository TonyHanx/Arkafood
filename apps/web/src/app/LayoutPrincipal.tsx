import { Outlet } from 'react-router';

import { ProveedorAvisos } from '../components/ProveedorAvisos';
import { NavegacionPrincipal } from './NavegacionPrincipal';

export function LayoutPrincipal() {
  return (
    <ProveedorAvisos>
      <div className="lg:flex">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:text-ink"
        >
          Saltar al contenido
        </a>
        <NavegacionPrincipal />
        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-page px-4 pt-6 pb-28 lg:px-10 lg:pt-10 lg:pb-10"
        >
          <Outlet />
        </main>
      </div>
    </ProveedorAvisos>
  );
}
