import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFoodsApi, FOODS, MI_WHEY } from '../../test/fakeFoodsApi';
import { choose, fill, findTitle, press } from '../../test/forms';
import { type FetchHandler, mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';
import type { FoodInput } from './api';

const KCAL_MISMATCH = 'Las calorías no cuadran con los macros. Revisa la etiqueta.';
const MACROS_OVER =
  'Proteína, carbohidratos, grasa y alcohol suman 244.5 g, más que la porción de 33 g. ' +
  'Revisa si sobra un cero.';

function fillWheyLabel({ protein = '24', kcal = '120' } = {}) {
  fill('Nombre', 'Mi whey');
  fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'suplementos' } });
  fill('Nombre de la porción', '1 scoop');
  fill(/^Gramos/, '33');
  fill(/^Energía/, kcal);
  fill(/^Proteína/, protein);
  fill(/^Carbohidratos totales \(incluye fibra\)/, '3');
  fill(/^Grasa/, '1,5');
  choose('Animal');
}

const WHEY_INPUT: FoodInput = {
  name: 'Mi whey',
  category_id: 'suplementos',
  serving_label: '1 scoop',
  serving_g: 33,
  nutrients_per: 'serving',
  kcal: 120,
  protein_g: 24,
  carbs_g: 3,
  fat_g: 1.5,
  fiber_g: 0,
  alcohol_g: 0,
  animal_protein_pct: 100,
  extra_servings: [],
  confirm_kcal_mismatch: false,
};

/** The API's answer to a label whose kcal do not match, until the person confirms them. */
const askToConfirmKcal: FetchHandler = (url, { method, body }) =>
  url.pathname === '/api/v1/foods' &&
  method === 'POST' &&
  !(body as FoodInput).confirm_kcal_mismatch
    ? errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
        confirm_kcal_mismatch: KCAL_MISMATCH,
      })
    : undefined;

describe('PaginaNuevoAlimento', () => {
  it('creates a food from a search with no results and opens it to add', async () => {
    const fetchMock = mockFetch();
    const router = renderApp('/agregar?q=whey&comida=desayuno');

    fireEvent.click(await screen.findByRole('link', { name: 'Crear «whey»' }));

    expect(await findTitle('Nuevo alimento')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveValue('whey');
    expect(screen.getByRole('radio', { name: 'Por porción' })).toBeChecked();
    fillWheyLabel();
    expect(screen.getByRole('radio', { name: 'Por porción (33 g)' })).toBeChecked();
    press('Guardar alimento');

    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.getByRole('heading', { name: 'Mi whey' })).toBeInTheDocument();
    expect(sheet.getByText('1 scoop (33 g)')).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Agregar a desayuno' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/agregar');
    expect(router.state.location.search).toBe('?q=whey&comida=desayuno');
    expect(sentBodies(fetchMock, 'POST', '/foods')).toEqual([WHEY_INPUT]);
  });

  it('shows the food as the search will, while the label is typed', async () => {
    mockFetch();
    renderApp('/alimentos/nuevo');
    const preview = within(
      await screen.findByRole('region', { name: 'Así se verá en tu búsqueda' }),
    );
    expect(
      preview.getByText('Completa la porción y los valores para ver cómo queda.'),
    ).toBeInTheDocument();

    fillWheyLabel();

    expect(preview.getByText('Mi whey')).toBeInTheDocument();
    expect(preview.getByText('Alto en proteína')).toBeInTheDocument();
    expect(preview.getByText('24 g de proteína en 1 scoop')).toBeInTheDocument();
    expect(preview.getByText('120 kcal')).toBeInTheDocument();
    expect(preview.getByText('Por 100 g: 364 kcal y 72.7 g de proteína.')).toBeInTheDocument();

    choose('Por 100 g');
    expect(preview.getByText('7.9 g de proteína en 1 scoop')).toBeInTheDocument();
    expect(preview.getByText('Por 100 g: 120 kcal y 24 g de proteína.')).toBeInTheDocument();
  });

  it('asks before saving kcal that do not match the macros', async () => {
    const fetchMock = mockFetch(askToConfirmKcal);
    const router = renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');
    fillWheyLabel({ kcal: '12' });

    press('Guardar alimento');

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent(KCAL_MISMATCH);
    expect(warning).toHaveTextContent('Con esos macros serían unas 122 kcal por porción.');
    press('Guardar de todas formas');

    await waitFor(() => expect(router.state.location.pathname).toBe('/agregar'));
    expect(
      sentBodies(fetchMock, 'POST', '/foods').map(
        (body) => (body as FoodInput).confirm_kcal_mismatch,
      ),
    ).toEqual([false, true]);
  });

  it('asks again once a value of the label changes', async () => {
    mockFetch(askToConfirmKcal);
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');
    fillWheyLabel({ kcal: '12' });
    press('Guardar alimento');
    expect(await screen.findByRole('alert')).toHaveTextContent(KCAL_MISMATCH);

    fill(/^Energía/, '120');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fill(/^Energía/, '12');
    expect(screen.getByRole('alert')).toHaveTextContent(KCAL_MISMATCH);
  });

  it('shows a zero too many in the macros below them, until one changes', async () => {
    mockFetch((url, { method }) =>
      url.pathname === '/api/v1/foods' && method === 'POST'
        ? errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
            macros: MACROS_OVER,
          })
        : undefined,
    );
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');
    fillWheyLabel({ protein: '240' });

    press('Guardar alimento');

    expect(await screen.findByRole('alert')).toHaveTextContent(MACROS_OVER);
    expect(
      screen.getByRole('group', { name: 'Valores nutricionales' }),
    ).toHaveAccessibleDescription(MACROS_OVER);
    fill(/^Proteína/, '24');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('a name you already use goes back to its field', async () => {
    mockFetch(createFoodsApi({ foods: [...FOODS, MI_WHEY] }).handler);
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');
    fillWheyLabel();

    press('Guardar alimento');

    const name = screen.getByLabelText('Nombre');
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Ya tienes un alimento con ese nombre.');
  });

  it('checks every field before sending anything', async () => {
    const fetchMock = mockFetch();
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');

    press('Guardar alimento');

    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveFocus());
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription(
      'Este campo es obligatorio.',
    );
    expect(screen.getByLabelText('Categoría')).toHaveAccessibleDescription('Elige una categoría.');
    fillWheyLabel();
    choose('Mixta');
    press('Guardar alimento');
    expect(await screen.findByLabelText(/^Parte de origen animal/)).toHaveAccessibleDescription(
      /Este campo es obligatorio\./,
    );
    expect(sentBodies(fetchMock, 'POST', '/foods')).toEqual([]);
  });

  it('adds and removes extra servings, eight at most', async () => {
    const fetchMock = mockFetch();
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');
    fillWheyLabel();

    press('Agregar otra porción');
    press('Agregar otra porción');
    const second = within(screen.getByRole('group', { name: 'Porción extra 2' }));
    fireEvent.change(second.getByLabelText('Nombre de la porción'), {
      target: { value: '1 cucharada' },
    });
    fireEvent.change(second.getByLabelText('Gramos'), { target: { value: '10' } });
    press('Quitar la porción 1');
    press('Guardar alimento');

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/foods')).toEqual([
        { ...WHEY_INPUT, extra_servings: [{ label: '1 cucharada', grams: 10 }] },
      ]),
    );
  });

  it('stops offering servings after the eighth', async () => {
    mockFetch();
    renderApp('/alimentos/nuevo');
    await findTitle('Nuevo alimento');

    for (let count = 0; count < 8; count += 1) {
      press('Agregar otra porción');
    }

    expect(screen.getByRole('group', { name: 'Porción extra 8' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Agregar otra porción' })).not.toBeInTheDocument();
  });
});
