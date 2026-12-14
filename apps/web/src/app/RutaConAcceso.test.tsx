import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createAccountApi, MEMBER, NEWCOMER } from '../test/fakeAccountApi';
import { findToday } from '../test/forms';
import { mockFetch } from '../test/mockFetch';
import { renderApp } from '../test/renderApp';
import { errorResponse } from '../test/responses';

const EXPIRED_NOTICE = 'Tu sesión terminó. Inicia sesión de nuevo.';

function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name });
}

describe('RutaConAcceso', () => {
  it.each(['/', '/agregar', '/alimentos/123', '/progreso', '/perfil', '/bienvenida'])(
    'sends a guest from %s to the login',
    async (path) => {
      mockFetch(createAccountApi(null));
      const router = renderApp(path);

      expect(await findTitle('Iniciar sesión')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
      expect(screen.queryByText(EXPIRED_NOTICE)).not.toBeInTheDocument();
    },
  );

  it.each(['/', '/agregar', '/perfil', '/login'])(
    'sends an account without a profile from %s to the onboarding',
    async (path) => {
      mockFetch(createAccountApi(NEWCOMER));
      const router = renderApp(path);

      expect(await findTitle('Te damos la bienvenida')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/bienvenida');
    },
  );

  it.each(['/login', '/registro', '/bienvenida'])(
    'sends a member from %s to today',
    async (path) => {
      mockFetch(createAccountApi(MEMBER));
      const router = renderApp(path);

      expect(await findToday()).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/');
    },
  );

  it('explains on the login that the session ended', async () => {
    let hasExpired = false;
    mockFetch((url) =>
      hasExpired && url.pathname.startsWith('/api/v1/foods')
        ? errorResponse(401, 'unauthorized', 'Inicia sesión para continuar.')
        : undefined,
    );
    const router = renderApp('/agregar');
    await screen.findByText('3 alimentos');

    hasExpired = true;
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lomo' } });

    expect(await findTitle('Iniciar sesión')).toBeInTheDocument();
    expect(screen.getByText(EXPIRED_NOTICE)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('offers to retry when the session cannot be checked', async () => {
    let isDown = true;
    mockFetch(() => {
      if (isDown) {
        throw new TypeError('Failed to fetch');
      }
      return undefined;
    });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar');

    isDown = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await findToday()).toBeInTheDocument();
  });
});
