import { createElement } from 'react';
import type { RouteObject } from 'react-router';

import { PaginaCrearCuenta } from '../features/acceso/PaginaCrearCuenta';
import { PaginaIniciarSesion } from '../features/acceso/PaginaIniciarSesion';
import { PaginaAgregar } from '../features/alimentos/PaginaAgregar';
import { PaginaDetalleAlimento } from '../features/alimentos/PaginaDetalleAlimento';
import { PaginaEditarAlimento } from '../features/alimentos/PaginaEditarAlimento';
import { PaginaNuevoAlimento } from '../features/alimentos/PaginaNuevoAlimento';
import { PaginaBienvenida } from '../features/bienvenida/PaginaBienvenida';
import { PaginaHoy } from '../features/diario/PaginaHoy';
import { PaginaPerfil } from '../features/perfil/PaginaPerfil';
import { PaginaProgreso } from '../features/progreso/PaginaProgreso';
import { LayoutPrincipal } from './LayoutPrincipal';
import { LayoutPublico } from './LayoutPublico';
import { PaginaNoEncontrada } from './PaginaNoEncontrada';
import { RutaConAcceso } from './RutaConAcceso';

// Spec section 8.1. Access screens go without the navigation bar.
export const routes: RouteObject[] = [
  {
    element: createElement(RutaConAcceso, { access: 'guest' }),
    children: [
      {
        Component: LayoutPublico,
        children: [
          { path: '/login', Component: PaginaIniciarSesion },
          { path: '/registro', Component: PaginaCrearCuenta },
        ],
      },
    ],
  },
  {
    element: createElement(RutaConAcceso, { access: 'newcomer' }),
    children: [
      {
        Component: LayoutPublico,
        children: [{ path: '/bienvenida', Component: PaginaBienvenida }],
      },
    ],
  },
  {
    element: createElement(RutaConAcceso, { access: 'member' }),
    children: [
      {
        Component: LayoutPrincipal,
        children: [
          { path: '/', Component: PaginaHoy },
          { path: '/agregar', Component: PaginaAgregar },
          { path: '/alimentos/nuevo', Component: PaginaNuevoAlimento },
          { path: '/alimentos/:id', Component: PaginaDetalleAlimento },
          { path: '/alimentos/:id/editar', Component: PaginaEditarAlimento },
          { path: '/progreso', Component: PaginaProgreso },
          { path: '/perfil', Component: PaginaPerfil },
          { path: '*', Component: PaginaNoEncontrada },
        ],
      },
    ],
  },
];
