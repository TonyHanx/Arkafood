import { Outlet } from 'react-router';

export function LayoutPublico() {
  return (
    <main id="contenido" className="mx-auto w-full max-w-md px-4 py-10">
      <p className="headline pb-8 text-xl text-primary">ArkaFood</p>
      <Outlet />
    </main>
  );
}
