import type { RouteObject } from 'react-router';

import { PaginaCrearCuenta } from '../features/acceso/PaginaCrearCuenta';
import { PaginaIniciarSesion } from '../features/acceso/PaginaIniciarSesion';
import { PaginaAgregar } from '../features/alimentos/PaginaAgregar';
import { PaginaDetalleAlimento } from '../features/alimentos/PaginaDetalleAlimento';
import { PaginaNuevoAlimento } from '../features/alimentos/PaginaNuevoAlimento';
import { PaginaBienvenida } from '../features/bienvenida/PaginaBienvenida';
import { PaginaHoy } from '../features/diario/PaginaHoy';
import { PaginaPerfil } from '../features/perfil/PaginaPerfil';
import { PaginaProgreso } from '../features/progreso/PaginaProgreso';
import { LayoutPrincipal } from './LayoutPrincipal';
import { LayoutPublico } from './LayoutPublico';
import { PaginaNoEncontrada } from './PaginaNoEncontrada';

// Spec section 8.1. Access screens go without the navigation bar.
export const routes: RouteObject[] = [
  {
    Component: LayoutPublico,
    children: [
      { path: '/login', Component: PaginaIniciarSesion },
      { path: '/registro', Component: PaginaCrearCuenta },
      { path: '/bienvenida', Component: PaginaBienvenida },
    ],
  },
  {
    Component: LayoutPrincipal,
    children: [
      { path: '/', Component: PaginaHoy },
      { path: '/agregar', Component: PaginaAgregar },
      { path: '/alimentos/nuevo', Component: PaginaNuevoAlimento },
      { path: '/alimentos/:id', Component: PaginaDetalleAlimento },
      { path: '/progreso', Component: PaginaProgreso },
      { path: '/perfil', Component: PaginaPerfil },
      { path: '*', Component: PaginaNoEncontrada },
    ],
  },
];
