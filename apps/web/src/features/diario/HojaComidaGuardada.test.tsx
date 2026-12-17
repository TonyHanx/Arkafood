import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createDiaryApi,
  DESAYUNO_GYM,
  HUEVO_ENTRY,
  PAN_ENTRY,
  savedMealOf,
} from '../../test/fakeDiaryApi';
import { HUEVO_FRITO, PAN_FRANCES } from '../../test/fakeFoodsApi';
import { fill, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';

const TODAY = '2026-09-24';
const LOG_PATH = `/saved-meals/${DESAYUNO_GYM.id}/log`;

beforeEach(() => {
  // 1 p. m. in Lima: lunch time.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-24T18:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

function withSavedMeals(...meals: (typeof DESAYUNO_GYM)[]) {
  return mockFetch(createDiaryApi(TODAY, [], meals));
}

async function openSavedMeal(path = '/agregar', name = /Desayuno de gym/) {
  renderApp(path);
  const list = within(await screen.findByRole('region', { name: 'Comidas guardadas' }));
  fireEvent.click(list.getByRole('button', { name }));
  return within(screen.getByRole('dialog'));
}

describe('HojaComidaGuardada', () => {
  it('adds a saved meal to the meal Agregar was opened for, and Hoy shows it', async () => {
    const fetchMock = withSavedMeals(DESAYUNO_GYM);
    renderApp('/');
    const emptyDinner = within(await screen.findByRole('region', { name: /^Cena/ }));
    fireEvent.click(emptyDinner.getByRole('link', { name: 'Agregar a cena' }));
    const list = within(await screen.findByRole('region', { name: 'Comidas guardadas' }));
    fireEvent.click(list.getByRole('button', { name: /Desayuno de gym/ }));
    const sheet = within(screen.getByRole('dialog'));

    expect(sheet.getByRole('heading', { name: 'Desayuno de gym' })).toBeInTheDocument();
    expect(sheet.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Pan francés × 2176 kcal',
      'Huevo frito 98 kcal',
    ]);
    expect(sheet.getByRole('status')).toHaveTextContent(
      'Total274 kcal12.7 g de proteína, 32 g de carbohidratos y 10.1 g de grasa',
    );
    expect(sheet.getByLabelText('Tiempo de comida')).toHaveValue('dinner');
    press('Agregar a cena');

    expect(await screen.findByText('Agregado a cena')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', LOG_PATH)).toEqual([{ date: TODAY, meal: 'dinner' }]);
    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));
    const dinner = within(await screen.findByRole('region', { name: /^Cena/ }));
    // The day was already on screen once: it shows again from the cache, then up to date.
    await waitFor(() =>
      expect(dinner.queryAllByRole('listitem').map((row) => row.textContent)).toEqual([
        'Pan francés × 2176 kcal',
        'Huevo frito 98 kcal',
      ]),
    );
  });

  it('suggests the meal of the hour and keeps the day of the search', async () => {
    const fetchMock = withSavedMeals(DESAYUNO_GYM);
    const sheet = await openSavedMeal('/agregar?fecha=2026-09-20');
    expect(sheet.getByLabelText('Tiempo de comida')).toHaveValue('lunch');

    fireEvent.change(sheet.getByLabelText('Tiempo de comida'), { target: { value: 'breakfast' } });
    press('Agregar a desayuno');

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', LOG_PATH)).toEqual([
        { date: '2026-09-20', meal: 'breakfast' },
      ]),
    );
    expect(await screen.findByRole('link', { name: 'Ver el día' })).toHaveAttribute(
      'href',
      '/?fecha=2026-09-20',
    );
  });

  it('says which archived foods stay out', async () => {
    withSavedMeals(
      savedMealOf(DESAYUNO_GYM.id, 'Desayuno de gym', [PAN_ENTRY, HUEVO_ENTRY], [HUEVO_FRITO.id]),
    );
    const sheet = await openSavedMeal();

    const [, huevo] = sheet.getAllByRole('listitem');
    expect(huevo).toHaveTextContent('Huevo frito —Ya no está disponible');
    expect(sheet.getByRole('status')).toHaveTextContent('Total176 kcal');
    press('Agregar a almuerzo');

    expect(
      await screen.findByText(
        'Agregado a almuerzo. Huevo frito ya no está disponible y no se agregó.',
      ),
    ).toBeInTheDocument();
  });

  it('cannot add a meal whose foods are all archived', async () => {
    withSavedMeals(savedMealOf(DESAYUNO_GYM.id, 'Desayuno de gym', [PAN_ENTRY], [PAN_FRANCES.id]));
    const sheet = await openSavedMeal();

    expect(sheet.getByText('Ninguno de sus alimentos sigue disponible.')).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Agregar a almuerzo' })).toBeDisabled();
  });

  it('renames a saved meal', async () => {
    const fetchMock = withSavedMeals(
      DESAYUNO_GYM,
      savedMealOf('saved-lonchera', 'Lonchera', [PAN_ENTRY]),
    );
    const sheet = await openSavedMeal();
    press('Cambiar nombre');
    expect(sheet.getByLabelText('Nombre')).toHaveValue('Desayuno de gym');

    fill('Nombre', 'lonchera');
    press('Guardar nombre');
    expect(await sheet.findByText('Ya tienes una comida guardada con ese nombre.')).toBeVisible();
    fill('Nombre', 'Desayuno de semana');
    press('Guardar nombre');

    expect(await sheet.findByRole('heading', { name: 'Desayuno de semana' })).toBeInTheDocument();
    expect(screen.getByText('Cambios guardados')).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Agregar a almuerzo' })).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PATCH', `/saved-meals/${DESAYUNO_GYM.id}`)).toEqual([
      { name: 'lonchera' },
      { name: 'Desayuno de semana' },
    ]);
  });

  it('goes back to the meal without renaming it', async () => {
    const fetchMock = withSavedMeals(DESAYUNO_GYM);
    await openSavedMeal();
    press('Cambiar nombre');

    press('Cancelar');

    expect(screen.getByRole('button', { name: 'Agregar a almuerzo' })).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PATCH', `/saved-meals/${DESAYUNO_GYM.id}`)).toEqual([]);
  });

  it('deletes a saved meal and brings it back with "Deshacer"', async () => {
    const fetchMock = withSavedMeals(DESAYUNO_GYM);
    await openSavedMeal();

    press('Eliminar comida');

    expect(await screen.findByText('Comida eliminada')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Comidas guardadas' })).not.toBeInTheDocument(),
    );
    press('Deshacer');

    expect(await screen.findByText('Comida restaurada')).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Comidas guardadas' })).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'DELETE', `/saved-meals/${DESAYUNO_GYM.id}`)).toHaveLength(1);
    expect(sentBodies(fetchMock, 'POST', `/saved-meals/${DESAYUNO_GYM.id}/restore`)).toHaveLength(
      1,
    );
  });
});
