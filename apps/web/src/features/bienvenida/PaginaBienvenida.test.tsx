import { act, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createAccountApi, NEWCOMER } from '../../test/fakeAccountApi';
import { choose, fill, findTitle, findToday, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';

const CASE_A = {
  sex: 'male',
  birth_date: '2005-03-10',
  height_cm: 175,
  weight_kg: 75,
  activity_level: 'high',
  goal: 'gain',
  goal_rate_kg_week: 0.25,
  protein_g_per_kg: 1.8,
  fat_pct: 25,
};

async function start(path = '/bienvenida') {
  const fetchMock = mockFetch(createAccountApi(NEWCOMER));
  const router = renderApp(path);
  await findTitle('Te damos la bienvenida');
  return { fetchMock, router };
}

async function completeBasics() {
  choose('Masculino');
  fill('Fecha de nacimiento', '2005-03-10');
  fill(/^Talla/, '175');
  press('Continuar');
  await findTitle('¿Cuánto pesas hoy?');
}

async function completeWeight() {
  fill(/^Peso de hoy/, '75');
  press('Continuar');
  await findTitle('¿Cuánto ejercicio haces?');
}

async function completeActivity() {
  choose('Ejercicio intenso 6 o 7 días por semana');
  press('Continuar');
  await findTitle('¿Cuál es tu objetivo?');
}

async function reachSummary() {
  await completeBasics();
  await completeWeight();
  await completeActivity();
  choose('Subir de peso');
  press('Ver mis metas');
  await findTitle('Tus metas diarias');
}

describe('PaginaBienvenida', () => {
  it('goes from the first question to today with the targets in view', async () => {
    const { fetchMock } = await start();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();

    await reachSummary();

    expect(await screen.findByText('3,280')).toBeInTheDocument();
    expect(
      screen.getByText('Gastas unas 3,008 kcal al día; sumamos 275 para subir 0.25 kg por semana.'),
    ).toBeInTheDocument();
    expect(screen.getByText('1.8 g por cada kg de tu peso.')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', '/targets/preview')).toEqual([CASE_A]);
    expect(sentBodies(fetchMock, 'PUT', '/profile')).toEqual([]);

    press('Empezar');

    expect(await findToday()).toBeInTheDocument();
    expect(
      await screen.findByText('Te quedan 3,280 kcal. Llevas 0 de 3,280 kcal.'),
    ).toBeInTheDocument();
    expect(screen.getByText('3,280')).toBeInTheDocument();
    expect(screen.getByText(/0 de 135 g/)).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/profile')).toEqual([CASE_A]);
  });

  it('keeps the answers when going back', async () => {
    const { router } = await start();
    await completeBasics();
    expect(screen.getByText('Paso 2 de 4')).toBeInTheDocument();
    fill(/^Peso de hoy/, '75');

    press('Volver');

    await findTitle('Te damos la bienvenida');
    expect(screen.getByRole('radio', { name: 'Masculino' })).toBeChecked();
    expect(screen.getByLabelText('Fecha de nacimiento')).toHaveValue('2005-03-10');
    expect(screen.getByLabelText(/^Talla/)).toHaveValue('175');

    press('Continuar');
    await findTitle('¿Cuánto pesas hoy?');
    expect(screen.getByLabelText(/^Peso de hoy/)).toHaveValue('75');

    // The phone's back button works like "Volver".
    await act(() => router.navigate(-1));
    expect(await findTitle('Te damos la bienvenida')).toBeInTheDocument();
  });

  it('does not continue with missing or impossible answers', async () => {
    await start();

    fill('Fecha de nacimiento', '2020-01-01');
    fill(/^Talla/, '17');
    press('Continuar');

    expect(await screen.findByText('Elige una opción.')).toBeInTheDocument();
    expect(screen.getByText('Debes tener entre 14 y 100 años.')).toBeInTheDocument();
    expect(screen.getByText('Debe estar entre 100 y 250 cm.')).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();

    choose('Femenino');
    await waitFor(() => expect(screen.queryByText('Elige una opción.')).not.toBeInTheDocument());
  });

  it('moves the focus to the title of each step', async () => {
    await start();

    await completeBasics();

    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it.each(['/bienvenida?paso=3', '/bienvenida?paso=5', '/bienvenida?paso=1.5'])(
    'starts over at %s when there are no answers',
    async (path) => {
      const { router } = await start(path);

      expect(screen.getByText('Paso 1 de 4')).toBeInTheDocument();
      expect(router.state.location.search).toBe('');
    },
  );

  it('suggests the rate and the protein of each goal, but keeps a chosen protein', async () => {
    await start();
    await completeBasics();
    await completeWeight();
    await completeActivity();
    const protein = () => screen.getByLabelText(/^Proteína por kg de peso/);

    choose('Bajar de peso');
    expect(await screen.findByRole('radio', { name: '0.5 kg' })).toBeChecked();
    expect(protein()).toHaveValue('2');

    choose('Mantener mi peso');
    await waitFor(() => expect(protein()).toHaveValue('1.6'));
    expect(screen.queryByRole('radio', { name: '0.5 kg' })).not.toBeInTheDocument();

    fill(/^Proteína por kg de peso/, '2.2');
    choose('Subir de peso');
    expect(await screen.findByRole('radio', { name: '0.25 kg' })).toBeChecked();
    expect(protein()).toHaveValue('2.2');
  });

  it('shows why the profile could not be saved', async () => {
    const accountApi = createAccountApi(NEWCOMER);
    mockFetch((url, request) =>
      request.method === 'PUT'
        ? errorResponse(500, 'internal_error', 'Algo salió mal de nuestro lado.')
        : accountApi(url, request),
    );
    renderApp('/bienvenida');
    await findTitle('Te damos la bienvenida');
    await reachSummary();
    await screen.findByText('3,280');

    press('Empezar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal de nuestro lado.');
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeEnabled();
  });

  it('lets a new account sign out', async () => {
    await start();

    press('Cerrar sesión');

    expect(await findTitle('Iniciar sesión')).toBeInTheDocument();
  });
});
