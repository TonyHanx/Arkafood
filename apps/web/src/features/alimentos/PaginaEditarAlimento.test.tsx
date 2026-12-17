import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFoodsApi, FOODS, MI_WHEY, PECHUGA } from '../../test/fakeFoodsApi';
import { fill, findTitle, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';

function withMiWhey() {
  return mockFetch(createFoodsApi({ foods: [...FOODS, MI_WHEY] }).handler);
}

describe('PaginaEditarAlimento', () => {
  it('opens from the detail with the values per 100 g and goes back to it', async () => {
    const fetchMock = withMiWhey();
    const router = renderApp(`/alimentos/${MI_WHEY.id}`);
    fireEvent.click(await screen.findByRole('link', { name: 'Editar' }));

    expect(await findTitle('Editar alimento')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Por 100 g' })).toBeChecked();
    expect(screen.getByLabelText(/^Energía/)).toHaveValue('363.6');
    expect(screen.getByRole('radio', { name: 'Animal' })).toBeChecked();
    const typical = within(screen.getByRole('region', { name: 'Porción típica' }));
    expect(typical.getByLabelText('Nombre de la porción')).toHaveValue('1 scoop');
    const spoon = within(screen.getByRole('group', { name: 'Porción extra 1' }));
    expect(spoon.getByLabelText('Nombre de la porción')).toHaveValue('1 cucharada');

    fill('Nombre', 'Mi whey isolate');
    press('Guardar alimento');

    expect(await findTitle('Mi whey isolate')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/alimentos/${MI_WHEY.id}`);
    expect(screen.getByText('Cambios guardados')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', `/foods/${MI_WHEY.id}`)).toEqual([
      {
        name: 'Mi whey isolate',
        category_id: 'suplementos',
        serving_label: '1 scoop',
        serving_g: 33,
        nutrients_per: '100g',
        kcal: 363.6,
        protein_g: 72.73,
        carbs_g: 9.09,
        fat_g: 4.55,
        fiber_g: 0,
        alcohol_g: 0,
        animal_protein_pct: 100,
        extra_servings: [{ label: '1 cucharada', grams: 10 }],
        confirm_kcal_mismatch: false,
      },
    ]);
  });

  it('goes back to the detail when it is cancelled', async () => {
    const fetchMock = withMiWhey();
    renderApp(`/alimentos/${MI_WHEY.id}`);
    fireEvent.click(await screen.findByRole('link', { name: 'Editar' }));
    await findTitle('Editar alimento');

    press('Cancelar');

    expect(await findTitle('Mi whey')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', `/foods/${MI_WHEY.id}`)).toEqual([]);
  });

  it('opened from a link, saving shows the detail', async () => {
    withMiWhey();
    const router = renderApp(`/alimentos/${MI_WHEY.id}/editar`);
    await findTitle('Editar alimento');

    press('Guardar alimento');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/alimentos/${MI_WHEY.id}`));
    expect(await findTitle('Mi whey')).toBeInTheDocument();
  });

  it('a food of the catalog cannot be edited', async () => {
    mockFetch();
    renderApp(`/alimentos/${PECHUGA.id}/editar`);

    expect(await findTitle('Este alimento no se puede editar')).toBeInTheDocument();
    expect(screen.getByText('Solo puedes editar los alimentos que creaste.')).toBeInTheDocument();
  });

  it('an archived food cannot be edited either', async () => {
    mockFetch(createFoodsApi({ foods: [{ ...MI_WHEY, is_archived: true }] }).handler);
    renderApp(`/alimentos/${MI_WHEY.id}/editar`);

    expect(await findTitle('Este alimento no se puede editar')).toBeInTheDocument();
  });

  it('leaves the history as it was, so going back returns to the search', async () => {
    withMiWhey();
    const router = renderApp('/agregar?q=whey');
    fireEvent.click(await screen.findByRole('button', { name: /Mi whey/ }));
    fireEvent.click(screen.getByRole('link', { name: 'Ver detalle' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Editar' }));
    await findTitle('Editar alimento');

    press('Guardar alimento');
    await findTitle('Mi whey');
    await router.navigate(-1);

    expect(router.state.location.pathname).toBe('/agregar');
    expect(router.state.location.search).toBe('?q=whey');
  });
});
