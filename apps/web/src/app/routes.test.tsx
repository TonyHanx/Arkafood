import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';

import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

function mainNav() {
  return screen.getByRole('navigation', { name: 'Principal' });
}

describe('routes', () => {
  it.each([
    ['/', 'Hoy'],
    ['/agregar', 'Agregar'],
    ['/alimentos/123', 'Detalle del alimento'],
    ['/alimentos/nuevo', 'Nuevo alimento personalizado'],
    ['/progreso', 'Progreso'],
    ['/perfil', 'Perfil'],
    ['/login', 'Iniciar sesión'],
    ['/registro', 'Crear cuenta'],
    ['/bienvenida', 'Te damos la bienvenida'],
  ])('renders %s with its title', (path, title) => {
    renderAt(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('shows the four destinations and marks the active one', () => {
    renderAt('/progreso');

    const links = within(mainNav()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Hoy', 'Agregar', 'Progreso', 'Perfil']);
    expect(within(mainNav()).getByRole('link', { name: 'Progreso' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(mainNav()).getByRole('link', { name: 'Hoy' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('hides the navigation on access screens', () => {
    renderAt('/login');

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('offers a way back to today on unknown routes', () => {
    renderAt('/no-existe');

    expect(
      screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a hoy' })).toHaveAttribute('href', '/');
  });
});
