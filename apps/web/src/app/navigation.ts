import type { ComponentType, SVGProps } from 'react';

import { IconoAgregar, IconoPerfil, IconoProgreso, IconoHoy } from '../components/iconos';

export type NavItem = {
  to: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Hoy', Icon: IconoHoy },
  { to: '/agregar', label: 'Agregar', Icon: IconoAgregar },
  { to: '/progreso', label: 'Progreso', Icon: IconoProgreso },
  { to: '/perfil', label: 'Perfil', Icon: IconoPerfil },
];
