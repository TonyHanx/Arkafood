import type { ComponentType, SVGProps } from 'react';

import { IconoAgregar, IconoPerfil, IconoProgreso, IconoHoy } from '../components/iconos';

export type NavItem = {
  to: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Routes that open from this destination and keep it marked. */
  section?: string;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Hoy', Icon: IconoHoy },
  { to: '/agregar', label: 'Agregar', Icon: IconoAgregar, section: '/alimentos' },
  { to: '/progreso', label: 'Progreso', Icon: IconoProgreso },
  { to: '/perfil', label: 'Perfil', Icon: IconoPerfil },
];

/** 'page' on the item's own route and 'true' inside its section, for aria-current. */
export function currentOf({ to, section }: NavItem, pathname: string): 'page' | 'true' | undefined {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === to) {
    return 'page';
  }
  return section && path.startsWith(`${section}/`) ? 'true' : undefined;
}
