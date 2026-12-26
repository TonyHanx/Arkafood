import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDiaryApi } from '../../test/fakeDiaryApi';
import { CERVEZA, createFoodsApi, FOODS, LOMO_SALTADO, MI_WHEY } from '../../test/fakeFoodsApi';
import { fill, findTitle, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';

const ENTRIES = '/diary/entries';

beforeEach(() => {
  // 1 p. m. in Lima: lunch time.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-24T18:00:00Z') });
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

async function chooseFood(name: RegExp) {
  fireEvent.click(await screen.findByRole('button', { name }));
  return within(screen.getByRole('dialog'));
}

describe('adding a food', () => {
  it('suggests the meal of the hour and shows the food in the diary', async () => {
    const fetchMock = mockFetch();
    const router = renderApp('/');
    await screen.findByText('3,280');
    fireEvent.click(screen.getByRole('link', { name: 'Agregar' }));
    const sheet = await chooseFood(/Lomo saltado/);

    expect(sheet.getByText('1 plato (598 g)')).toBeInTheDocument();
    expect(sheet.getByLabelText('Tiempo de comida')).toHaveValue('lunch');
    expect(sheet.getByRole('status')).toHaveTextContent(
      '1,042 kcal46.4 g de proteína, 112.3 g de carbohidratos y 45.2 g de grasa',
    );
    press('½ porción');
    expect(sheet.getByRole('status')).toHaveTextContent('521 kcal');
    press('Agregar a almuerzo');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.getByText('Agregado a almuerzo')).toBeInTheDocument();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', ENTRIES)).toEqual([
        { date: '2026-09-24', meal: 'lunch', food_id: LOMO_SALTADO.id, servings: 0.5 },
      ]),
    );

    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));
    expect(await screen.findByText('2,759')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Lomo saltado.* × 0.5/ })).toBeEnabled();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByText('Agregado a almuerzo')).not.toBeInTheDocument();
  });

  it('shows its animal protein in the diary before the API answers', async () => {
    const respond = createDiaryApi('2026-09-24');
    mockFetch((url, request) =>
      request.method === 'POST' ? new Promise<Response>(() => {}) : respond(url, request),
    );
    renderApp('/');
    await screen.findByText('3,280');
    fireEvent.click(screen.getByRole('link', { name: 'Agregar' }));
    await chooseFood(/Lomo saltado/);
    press('Agregar a almuerzo');
    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));

    const protein = within(await screen.findByRole('region', { name: 'Tu proteína de hoy' }));
    expect(protein.getByText('75 % animal (34.8 g)')).toBeInTheDocument();
    expect(protein.getByText('25 % vegetal (11.6 g)')).toBeInTheDocument();
  });

  it('keeps the meal and the day it was opened for', async () => {
    const fetchMock = mockFetch();
    renderApp('/agregar?comida=cena&fecha=2026-09-23');

    expect(
      await screen.findByText('Se guardará en el miércoles 23 de setiembre.'),
    ).toBeInTheDocument();
    await chooseFood(/Lomo saltado/);
    press('Agregar a cena');

    expect(screen.getByRole('link', { name: 'Ver el día' })).toHaveAttribute(
      'href',
      '/?fecha=2026-09-23',
    );
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', ENTRIES)).toEqual([
        { date: '2026-09-23', meal: 'dinner', food_id: LOMO_SALTADO.id, servings: 1 },
      ]),
    );
  });

  it('adds from the detail page, for the meal the search was opened for', async () => {
    const fetchMock = mockFetch();
    renderApp('/agregar?comida=lonche&q=cerveza');
    await chooseFood(/Cerveza/);
    fireEvent.click(screen.getByRole('link', { name: 'Ver detalle' }));
    await findTitle('Cerveza rubia');

    press('Agregar');
    fill('Número de porciones', '2');
    press('Agregar a lonche');

    expect(await findTitle('Cerveza rubia')).toBeInTheDocument();
    expect(screen.getByText('Agregado a lonche')).toBeInTheDocument();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', ENTRIES)).toEqual([
        { date: '2026-09-24', meal: 'afternoon_snack', food_id: CERVEZA.id, servings: 2 },
      ]),
    );
  });

  it('cannot add an archived food', async () => {
    mockFetch((url) =>
      url.pathname.endsWith(CERVEZA.id)
        ? Response.json({ ...CERVEZA, is_archived: true })
        : undefined,
    );
    renderApp(`/alimentos/${CERVEZA.id}`);
    await findTitle('Cerveza rubia');

    expect(screen.queryByRole('button', { name: 'Agregar' })).not.toBeInTheDocument();
  });

  it('says what was not added when the connection fails, and retries', async () => {
    const respond = createDiaryApi('2026-09-24');
    let isOffline = false;
    const fetchMock = mockFetch((url, request) => {
      if (isOffline && request.method === 'POST') {
        throw new TypeError('Failed to fetch');
      }
      return respond(url, request);
    });
    renderApp('/');
    await screen.findByText('3,280');
    fireEvent.click(screen.getByRole('link', { name: 'Agregar a cena' }));
    await chooseFood(/Cerveza/);
    isOffline = true;
    act(() => onlineManager.setOnline(false));
    press('Agregar a cena');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se agregó Cerveza rubia. No pudimos conectar con el servidor.',
    );

    isOffline = false;
    act(() => onlineManager.setOnline(true));
    press('Reintentar');
    expect(screen.getByText('Agregado a cena')).toBeInTheDocument();
    await waitFor(() => expect(sentBodies(fetchMock, 'POST', ENTRIES)).toHaveLength(2));
    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));
    expect(await screen.findAllByRole('button', { name: /Cerveza rubia/ })).toHaveLength(1);
  });

  it('does not offer to repeat a request the API rejected', async () => {
    mockFetch((url, { method }) =>
      method === 'POST' && url.pathname.endsWith(ENTRIES)
        ? errorResponse(404, 'not_found', 'No encontramos ese alimento.')
        : undefined,
    );
    renderApp('/agregar');
    await chooseFood(/Cerveza/);
    press('Agregar a almuerzo');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se agregó Cerveza rubia. No encontramos ese alimento.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('closes without adding', async () => {
    const fetchMock = mockFetch();
    renderApp('/agregar');
    await chooseFood(/Cerveza/);

    press('Cerrar');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', ENTRIES)).toEqual([]);
  });

  it('adds with an extra serving of a food of your own', async () => {
    const foodsApi = createFoodsApi({ foods: [...FOODS, MI_WHEY] });
    const fetchMock = mockFetch(foodsApi.handler);
    renderApp('/agregar?q=whey&comida=desayuno');
    const sheet = await chooseFood(/Mi whey/);
    const serving = sheet.getByLabelText('Porción');
    expect(serving).toHaveValue('typical');
    expect(sheet.queryByText('1 scoop (33 g)', { selector: 'p' })).not.toBeInTheDocument();
    expect(sheet.getByRole('status')).toHaveTextContent('120 kcal');

    fireEvent.change(serving, { target: { value: MI_WHEY.extra_servings[0]?.id } });
    press('2 porciones');

    expect(sheet.getByRole('status')).toHaveTextContent('73 kcal');
    press('Agregar a desayuno');
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', ENTRIES)).toEqual([
        {
          date: '2026-09-24',
          meal: 'breakfast',
          food_id: MI_WHEY.id,
          servings: 2,
          serving_id: MI_WHEY.extra_servings[0]?.id,
        },
      ]),
    );
    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));
    expect(await screen.findByRole('button', { name: /Mi whey.* × 2/ })).toBeEnabled();
  });

  it('goes to edit a food of yours and comes back to the search', async () => {
    mockFetch(createFoodsApi({ foods: [...FOODS, MI_WHEY] }).handler);
    const router = renderApp('/agregar?q=whey');
    const sheet = await chooseFood(/Mi whey/);

    fireEvent.click(sheet.getByRole('link', { name: 'Editar' }));
    expect(await findTitle('Editar alimento')).toBeInTheDocument();
    press('Cancelar');

    expect(await screen.findByRole('searchbox')).toHaveValue('whey');
    expect(router.state.location.pathname).toBe('/agregar');
  });

  it('offers to edit only a food of yours, and its detail always', async () => {
    mockFetch();
    renderApp('/agregar?q=lomo');
    const sheet = await chooseFood(/Lomo saltado/);

    expect(sheet.getByRole('link', { name: 'Ver detalle' })).toHaveAttribute(
      'href',
      `/alimentos/${LOMO_SALTADO.id}`,
    );
    expect(sheet.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('marks the food as a favorite from the sheet', async () => {
    const fetchMock = mockFetch();
    renderApp('/agregar?q=lomo');
    const sheet = await chooseFood(/Lomo saltado/);

    fireEvent.click(sheet.getByRole('button', { name: 'Favorito' }));

    expect(sheet.getByRole('button', { name: 'Favorito' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PUT', `/foods/${LOMO_SALTADO.id}/favorite`)).toHaveLength(1),
    );
    expect(sheet.queryByLabelText('Porción')).not.toBeInTheDocument();
  });
});
