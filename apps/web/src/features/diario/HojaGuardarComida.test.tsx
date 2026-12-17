import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDiaryApi, DESAYUNO_GYM, SPEC_DAY } from '../../test/fakeDiaryApi';
import { fill, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';

const TODAY = '2026-09-24';
const NAME_TAKEN = 'Ya tienes una comida guardada con ese nombre.';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-24T17:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

async function openSaveSheet(meal: string) {
  renderApp('/');
  const section = within(await screen.findByRole('region', { name: new RegExp(`^${meal}`) }));
  fireEvent.click(await section.findByRole('button', { name: 'Guardar esta comida' }));
  return within(screen.getByRole('dialog', { name: 'Guardar comida' }));
}

describe('HojaGuardarComida', () => {
  it('saves a meal of the day and shows it in Agregar', async () => {
    const fetchMock = mockFetch(createDiaryApi(TODAY, SPEC_DAY));
    const sheet = await openSaveSheet('Desayuno');
    expect(sheet.getByLabelText('Nombre')).toHaveValue('Desayuno');

    fill('Nombre', 'Desayuno de gym');
    press('Guardar comida');

    expect(await screen.findByText('Comida guardada')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', '/saved-meals')).toEqual([
      { name: 'Desayuno de gym', date: TODAY, meal: 'breakfast' },
    ]);
    fireEvent.click(screen.getByRole('link', { name: 'Agregar a desayuno' }));
    const saved = within(await screen.findByRole('region', { name: 'Comidas guardadas' }));
    expect(saved.getByRole('button', { name: /Desayuno de gym/ })).toHaveTextContent(
      'Desayuno de gymPan francés y Huevo frito274 kcal',
    );
  });

  it('is offered only for meals with entries', async () => {
    mockFetch(createDiaryApi(TODAY, SPEC_DAY));
    renderApp('/');
    await screen.findByText('1,964');

    expect(screen.getAllByRole('button', { name: 'Guardar esta comida' })).toHaveLength(2);
    const midMorning = within(screen.getByRole('region', { name: /^Media mañana/ }));
    expect(midMorning.queryByRole('button', { name: 'Guardar esta comida' })).toBeNull();
  });

  it('stays open when selecting the name ends outside the sheet', async () => {
    mockFetch(createDiaryApi(TODAY, SPEC_DAY));
    await openSaveSheet('Desayuno');

    fireEvent.pointerDown(screen.getByLabelText('Nombre'));
    fireEvent.click(screen.getByRole('dialog'));

    expect(screen.getByRole('dialog', { name: 'Guardar comida' })).toBeInTheDocument();
  });

  it('a name you already use goes back to its field', async () => {
    const fetchMock = mockFetch(createDiaryApi(TODAY, SPEC_DAY, [DESAYUNO_GYM]));
    await openSaveSheet('Desayuno');

    fill('Nombre', ' desayuno de GYM ');
    press('Guardar comida');

    const name = screen.getByLabelText('Nombre');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription(NAME_TAKEN);
    expect(screen.getByRole('button', { name: 'Guardar comida' })).toBeEnabled();
    fill('Nombre', 'Desayuno largo');
    expect(name).not.toHaveAccessibleDescription(NAME_TAKEN);
    expect(sentBodies(fetchMock, 'POST', '/saved-meals')).toHaveLength(1);
  });

  it('checks the name before sending it', async () => {
    const fetchMock = mockFetch(createDiaryApi(TODAY, SPEC_DAY));
    await openSaveSheet('Almuerzo');

    fill('Nombre', '   ');
    press('Guardar comida');
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription(
      'Este campo es obligatorio.',
    );
    fill('Nombre', 'x'.repeat(61));
    press('Guardar comida');

    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription(
      'Usa como máximo 60 caracteres.',
    );
    expect(screen.getByLabelText('Nombre')).toHaveFocus();
    expect(sentBodies(fetchMock, 'POST', '/saved-meals')).toEqual([]);
  });

  it('shows what failed below the button', async () => {
    const respond = createDiaryApi(TODAY, SPEC_DAY);
    mockFetch((url, request) =>
      url.pathname === '/api/v1/saved-meals' && request.method === 'POST'
        ? errorResponse(500, 'internal_error', 'Algo salió mal de nuestro lado.')
        : respond(url, request),
    );
    await openSaveSheet('Desayuno');

    press('Guardar comida');

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal de nuestro lado.');
    expect(screen.getByRole('button', { name: 'Guardar comida' })).toBeEnabled();
  });
});
