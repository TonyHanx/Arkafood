import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { createAccountApi, NEWCOMER } from '../test/fakeAccountApi';
import { findToday } from '../test/forms';
import { mockFetch } from '../test/mockFetch';
import { renderApp } from '../test/renderApp';

beforeEach(() => {
  mockFetch();
});

const GUEST_TITLES = [
  ['/login', 'Iniciar sesión'],
  ['/registro', 'Crear cuenta'],
] as const;

const MEMBER_TITLES = [
  ['/agregar', 'Agregar'],
  ['/alimentos/123', 'No encontramos este alimento'],
  ['/alimentos/nuevo', 'Nuevo alimento'],
  ['/alimentos/123/editar', 'No encontramos este alimento'],
  ['/progreso', 'Progreso'],
  ['/perfil', 'Perfil'],
] as const;

async function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

function mainNav() {
  return screen.getByRole('navigation', { name: 'Principal' });
}

describe('routes', () => {
  it.each(MEMBER_TITLES)('renders %s with its title', async (path, title) => {
    renderApp(path);

    expect(await findTitle(title)).toBeInTheDocument();
  });

  it('renders / with the date of today', async () => {
    renderApp('/');

    expect(await findToday()).toBeInTheDocument();
  });

  it.each(GUEST_TITLES)('renders %s without a session', async (path, title) => {
    mockFetch(createAccountApi(null));
    renderApp(path);

    expect(await findTitle(title)).toBeInTheDocument();
  });

  it('renders /bienvenida for an account without a profile', async () => {
    mockFetch(createAccountApi(NEWCOMER));
    renderApp('/bienvenida');

    expect(await findTitle('Te damos la bienvenida')).toBeInTheDocument();
  });

  it('shows the four destinations and marks the active one', async () => {
    renderApp('/progreso');
    await findTitle('Progreso');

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

  it.each([
    ['/alimentos/123', 'No encontramos este alimento'],
    ['/alimentos/nuevo', 'Nuevo alimento'],
    ['/alimentos/123/editar', 'No encontramos este alimento'],
  ])('keeps Agregar marked on %s, which opens from it', async (path, title) => {
    renderApp(path);
    await findTitle(title);

    const marked = within(mainNav())
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'));
    expect(marked.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['Agregar', 'true'],
    ]);
  });

  it('marks no destination on an unknown route', async () => {
    renderApp('/progreso/no-existe');
    await findTitle('No encontramos esta página');

    const marked = within(mainNav())
      .getAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'));
    expect(marked).toEqual([]);
  });

  it('hides the navigation on access screens', async () => {
    mockFetch(createAccountApi(null));
    renderApp('/login');
    await findTitle('Iniciar sesión');

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('offers a way back to today on unknown routes', async () => {
    renderApp('/no-existe');

    expect(await findTitle('No encontramos esta página')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a hoy' })).toHaveAttribute('href', '/');
  });
});
