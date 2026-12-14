import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createAccountApi, PASSWORD } from '../../test/fakeAccountApi';
import { fill, findTitle, findToday, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';

describe('PaginaIniciarSesion', () => {
  it('signs in and opens today', async () => {
    const fetchMock = mockFetch(createAccountApi(null));
    renderApp('/login');
    await findTitle('Iniciar sesión');

    fill('Correo', ' arka@correo.com ');
    fill('Contraseña', PASSWORD);
    press('Iniciar sesión');

    expect(await findToday()).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', '/auth/login')).toEqual([
      { email: 'arka@correo.com', password: PASSWORD },
    ]);
  });

  it('shows the error of the API and stays on the form', async () => {
    mockFetch(createAccountApi(null));
    renderApp('/login');
    await findTitle('Iniciar sesión');

    fill('Correo', 'arka@correo.com');
    fill('Contraseña', 'otra clave');
    press('Iniciar sesión');

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
    expect(screen.queryByText(/Tu sesión terminó/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveValue('arka@correo.com');
  });

  it('asks for the missing fields without calling the API', async () => {
    const fetchMock = mockFetch(createAccountApi(null));
    renderApp('/login');
    await findTitle('Iniciar sesión');

    press('Iniciar sesión');

    expect(await screen.findAllByText('Este campo es obligatorio.')).toHaveLength(2);
    expect(screen.getByLabelText('Correo')).toHaveFocus();
    expect(screen.getByLabelText('Correo')).toHaveAccessibleDescription(
      'Este campo es obligatorio.',
    );
    expect(sentBodies(fetchMock, 'POST', '/auth/login')).toEqual([]);
  });

  it('can show the password', async () => {
    mockFetch(createAccountApi(null));
    renderApp('/login');
    await findTitle('Iniciar sesión');

    press('Mostrar contraseña');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text');

    press('Ocultar contraseña');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
  });
});

describe('PaginaCrearCuenta', () => {
  async function openForm() {
    const fetchMock = mockFetch(createAccountApi(null));
    renderApp('/registro');
    await findTitle('Crear cuenta');
    return fetchMock;
  }

  it('creates the account and opens the onboarding', async () => {
    const fetchMock = await openForm();

    fill('¿Cómo te llamas?', 'Ana');
    fill('Correo', 'ana@correo.com');
    fill('Contraseña', PASSWORD);
    press('Crear cuenta');

    expect(await findTitle('Te damos la bienvenida')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', '/auth/register')).toEqual([
      { display_name: 'Ana', email: 'ana@correo.com', password: PASSWORD },
    ]);
  });

  it('puts a taken email next to its field', async () => {
    await openForm();

    fill('¿Cómo te llamas?', 'Arka');
    fill('Correo', 'arka@correo.com');
    fill('Contraseña', PASSWORD);
    press('Crear cuenta');

    expect(await screen.findByText('Ya existe una cuenta con ese correo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toBeInvalid();
    expect(screen.getByLabelText('Correo')).toHaveFocus();
  });

  it('checks each field before sending', async () => {
    const fetchMock = await openForm();

    fill('Correo', 'ana-sin-arroba');
    fill('Contraseña', 'corta');
    press('Crear cuenta');

    expect(
      await screen.findByText('Escribe un correo válido, como nombre@correo.com.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Debe tener al menos 8 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('Este campo es obligatorio.')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', '/auth/register')).toEqual([]);
  });
});
