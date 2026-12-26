import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { todayInLima } from '../../lib/dates';
import { createAccountApi, MEMBER } from '../../test/fakeAccountApi';
import { choose, fill, findTitle, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';

async function openProfile() {
  const fetchMock = mockFetch(createAccountApi(MEMBER));
  renderApp('/perfil');
  await findTitle('Perfil');
  return fetchMock;
}

function section(name: string) {
  return within(screen.getByRole('region', { name }));
}

const CUSTOM = { kcal: 3000, protein_g: 150, carbs_g: 400, fat_g: 85 };

async function customizeTargets() {
  press('Editar metas');
  fill(/^Energía/, '3,000');
  fill(/^Proteína/, '150');
  fill(/^Carbohidratos/, '400');
  fill(/^Grasa/, '85');
  press('Guardar metas');
  await screen.findByText('Metas guardadas.');
}

describe('PaginaPerfil', () => {
  it('shows the account, the targets and the data', async () => {
    await openProfile();

    expect(screen.getByText('arka@correo.com')).toBeInTheDocument();
    expect(section('Tus metas').getByText('3,280')).toBeInTheDocument();
    expect(section('Tus metas').getByText('Calculadas con tus datos.')).toBeInTheDocument();
    const data = section('Tus datos');
    for (const value of [
      'Masculino',
      '10 de marzo de 2005',
      '175 cm',
      '75 kg',
      'Ejercicio intenso 6 o 7 días por semana',
      'Subir 0.25 kg por semana',
      '1.8 g por kg de peso',
      '25 % de tus kcal',
    ]) {
      expect(data.getByText(value)).toBeInTheDocument();
    }
  });

  it('saves the data without repeating an unchanged weight', async () => {
    const fetchMock = await openProfile();

    press('Editar datos');
    expect(screen.getByLabelText(/^Talla/)).toHaveValue('175');
    expect(screen.getByRole('radio', { name: '0.25 kg' })).toBeChecked();
    fill(/^Grasa/, '30');
    press('Guardar cambios');

    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(screen.getByText('30 % de tus kcal')).toBeInTheDocument();
    const [body] = sentBodies(fetchMock, 'PUT', '/profile');
    expect(body).toMatchObject({ fat_pct: 30, height_cm: 175, goal: 'gain' });
    expect(body).not.toHaveProperty('weight_kg');
  });

  it('sends a new weight as the one of today', async () => {
    const fetchMock = await openProfile();

    press('Editar datos');
    fill(/^Peso de hoy/, '76,5');
    press('Guardar cambios');

    expect(await screen.findByText('76.5 kg')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/profile')[0]).toMatchObject({ weight_kg: 76.5 });
  });

  it('cancels without saving', async () => {
    const fetchMock = await openProfile();

    press('Editar datos');
    choose('Femenino');
    press('Cancelar');

    expect(screen.getByText('Masculino')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/profile')).toEqual([]);
  });

  it('puts an API error next to its field', async () => {
    mockFetch((_, { method }) =>
      method === 'PUT'
        ? errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
            birth_date: 'Debes tener entre 14 y 100 años.',
          })
        : undefined,
    );
    renderApp('/perfil');
    await findTitle('Perfil');

    press('Editar datos');
    press('Guardar cambios');

    expect(await screen.findByText('Debes tener entre 14 y 100 años.')).toBeInTheDocument();
    expect(screen.getByLabelText('Fecha de nacimiento')).toBeInvalid();
  });

  it('customizes the targets and goes back to the suggested ones', async () => {
    const fetchMock = await openProfile();

    await customizeTargets();

    expect(sentBodies(fetchMock, 'PUT', '/targets/current')).toEqual([CUSTOM]);
    const targets = section('Tus metas');
    expect(targets.getByText('3,000')).toBeInTheDocument();
    expect(targets.getByText('42 g')).toBeInTheDocument();
    expect(targets.getByText(/Las personalizaste/)).toBeInTheDocument();

    press('Volver a las metas sugeridas');

    expect(await targets.findByText('Volviste a las metas sugeridas.')).toBeInTheDocument();
    expect(targets.getByText('3,280')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Volver a las metas sugeridas' }),
    ).not.toBeInTheDocument();
  });

  it('tells how much the macros add up to while editing', async () => {
    await openProfile();
    press('Editar metas');
    expect(screen.getByText(/Tus macros suman 3,279 kcal: 1 menos/)).toBeInTheDocument();

    fill(/^Carbohidratos/, '500');
    expect(
      await screen.findByText(/Tus macros suman 3,359 kcal: 79 más que tu meta/),
    ).toBeInTheDocument();

    fill(/^Carbohidratos/, '');
    await waitFor(() => expect(screen.queryByText(/Tus macros suman/)).not.toBeInTheDocument());
  });

  it('refreshes the days of the diary, which show the targets too', async () => {
    const fetchMock = mockFetch(createAccountApi(MEMBER));
    renderApp('/');
    await screen.findByText('Te quedan 3,280 kcal. Llevas 0 de 3,280 kcal.');
    // Hoy also reads the day before, to offer copying it: this counts today only.
    const todayPath = `/api/v1/diary/${todayInLima()}`;
    const diaryRequests = () =>
      fetchMock.mock.calls.filter(([input]) => input.startsWith(todayPath)).length;
    expect(diaryRequests()).toBe(1);

    fireEvent.click(screen.getByRole('link', { name: 'Perfil' }));
    await findTitle('Perfil');
    await customizeTargets();
    fireEvent.click(screen.getByRole('link', { name: 'Hoy' }));

    await screen.findByText('Te quedan 3,280 kcal. Llevas 0 de 3,280 kcal.');
    await waitFor(() => expect(diaryRequests()).toBe(2));
  });

  it('checks the limits of the targets', async () => {
    const fetchMock = await openProfile();
    press('Editar metas');

    fill(/^Energía/, '900');
    fill(/^Grasa/, '90.5');
    press('Guardar metas');

    expect(await screen.findByText('Debe estar entre 1,000 y 6,000 kcal.')).toBeInTheDocument();
    expect(screen.getByText('Escribe un número entero.')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/targets/current')).toEqual([]);
  });

  it('says that the data does not change custom targets', async () => {
    await openProfile();
    await customizeTargets();

    press('Editar datos');
    press('Guardar cambios');

    expect(
      await screen.findByText('Cambios guardados. Tus metas personalizadas siguen igual.'),
    ).toBeInTheDocument();
    expect(section('Tus metas').getByText('3,000')).toBeInTheDocument();
    expect(screen.queryByText('Metas guardadas.')).not.toBeInTheDocument();
  });

  it('keeps the focus in the section when its form opens and closes', async () => {
    await openProfile();
    const heading = screen.getByRole('heading', { name: 'Tus datos' });

    press('Editar datos');
    expect(heading).toHaveFocus();

    press('Guardar cambios');
    await screen.findByText('Cambios guardados.');
    expect(heading).toHaveFocus();
  });

  it('signs out to a clean login', async () => {
    await openProfile();

    press('Cerrar sesión');

    expect(await findTitle('Iniciar sesión')).toBeInTheDocument();
    expect(screen.queryByText(/Tu sesión terminó/)).not.toBeInTheDocument();
  });
});
