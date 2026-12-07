import type { ComponentType, SVGProps } from 'react';

import { AddIcon, ProfileIcon, ProgressIcon, TodayIcon } from '../components/icons';

export type NavItem = {
  to: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Hoy', Icon: TodayIcon },
  { to: '/agregar', label: 'Agregar', Icon: AddIcon },
  { to: '/progreso', label: 'Progreso', Icon: ProgressIcon },
  { to: '/perfil', label: 'Perfil', Icon: ProfileIcon },
];
