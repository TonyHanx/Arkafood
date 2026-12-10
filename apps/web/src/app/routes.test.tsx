import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { mockFetch } from '../test/fakeFoodsApi';
import { renderApp } from '../test/renderApp';

beforeEach(() => {
  mockFetch();
});

function mainNav() {
  return screen.getByRole('navigation', { name: 'Principal' });
}

describe('routes', () => {
  it.each([
    ['/', 'Hoy'],
    ['/agregar', 'Agregar'],
    ['/alimentos/123', 'No encontramos este alimento'],
    ['/alimentos/nuevo', 'Nuevo alimento personalizado'],
    ['/progreso', 'Progreso'],
    ['/perfil', 'Perfil'],
    ['/login', 'Iniciar sesión'],
    ['/registro', 'Crear cuenta'],
    ['/bienvenida', 'Te damos la bienvenida'],
  ])('renders %s with its title', async (path, title) => {
    renderApp(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('shows the four destinations and marks the active one', () => {
    renderApp('/progreso');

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
    renderApp('/login');

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('offers a way back to today on unknown routes', () => {
    renderApp('/no-existe');

    expect(
      screen.getByRole('heading', { level: 1, name: 'No encontramos esta página' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a hoy' })).toHaveAttribute('href', '/');
  });
});
