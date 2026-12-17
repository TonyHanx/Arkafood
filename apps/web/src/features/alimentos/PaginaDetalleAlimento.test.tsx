import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CERVEZA, createFoodsApi, FOODS, LOMO_SALTADO, MI_WHEY } from '../../test/fakeFoodsApi';
import { findTitle, press } from '../../test/forms';
import { mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse } from '../../test/responses';

function nutrientRow(name: string) {
  return screen.getByRole('row', { name: new RegExp(`^${name}`) });
}

describe('PaginaDetalleAlimento', () => {
  it('shows a dish per serving and per 100 g, with its recipe', async () => {
    mockFetch();
    renderApp(`/alimentos/${LOMO_SALTADO.id}`);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Lomo saltado con arroz y papas fritas',
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Platos de fondo')).toBeInTheDocument();
    expect(screen.getByText('1,042')).toBeInTheDocument();
    expect(screen.getByText('en 1 plato (598 g)')).toBeInTheDocument();
    expect(screen.getByText(/Proteína mixta: 75 % de origen animal\./)).toBeInTheDocument();

    expect(
      within(nutrientRow('Energía'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['1,042 kcal', '174 kcal']);
    expect(
      within(nutrientRow('Proteína'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['46.4 g', '7.8 g']);
    expect(
      within(nutrientRow('Grasa'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['45.2 g', '7.6 g']);
    expect(screen.queryByRole('row', { name: /^Alcohol/ })).not.toBeInTheDocument();

    expect(screen.getByText('Calculado desde su receta')).toBeInTheDocument();
    const recipe = screen.getByRole('region', { name: 'Qué incluye este plato' });
    const ingredients = within(recipe).getAllByRole('link');
    expect(ingredients).toHaveLength(9);
    expect(ingredients[0]).toHaveTextContent('Bistec de res a la plancha');
    expect(ingredients[0]).toHaveTextContent('120 g');
    expect(ingredients[0]).toHaveAttribute(
      'href',
      `/alimentos/${LOMO_SALTADO.components[0]?.food_id}`,
    );
  });

  it('shows alcohol, low protein and notes for a drink without recipe', async () => {
    mockFetch();
    renderApp(`/alimentos/${CERVEZA.id}`);

    await screen.findByRole('heading', { level: 1, name: 'Cerveza rubia' });
    expect(
      within(nutrientRow('Alcohol'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['13.9 g', '3.9 g']);
    expect(screen.getByText(/Aporta menos de 1 g de proteína por 100 g\./)).toBeInTheDocument();
    expect(screen.getByText('Valor de referencia')).toBeInTheDocument();
    expect(screen.getByText('Nota de prueba para la ficha.')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Qué incluye este plato' }),
    ).not.toBeInTheDocument();
  });

  it('goes back to the search page when opened directly', async () => {
    mockFetch();
    renderApp(`/alimentos/${CERVEZA.id}`);

    expect(await screen.findByRole('link', { name: 'Volver a la búsqueda' })).toHaveAttribute(
      'href',
      '/agregar',
    );
  });

  it.each([
    ['an unknown food', '00000000-0000-4000-8000-000000000000'],
    ['a malformed id', 'abc'],
  ])('offers to search again for %s', async (_case, id) => {
    mockFetch();
    renderApp(`/alimentos/${id}`);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'No encontramos este alimento' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar alimentos' })).toHaveAttribute(
      'href',
      '/agregar',
    );
  });

  it('shows the server error and retries', async () => {
    let failDetail = true;
    mockFetch((url) =>
      failDetail && url.pathname.endsWith(CERVEZA.id)
        ? errorResponse(
            500,
            'internal_error',
            'Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento.',
          )
        : undefined,
    );
    renderApp(`/alimentos/${CERVEZA.id}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento.',
    );

    failDetail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cerveza rubia' }),
    ).toBeInTheDocument();
  });

  it('marks a food as a favorite and takes it back', async () => {
    const fetchMock = mockFetch();
    renderApp(`/alimentos/${LOMO_SALTADO.id}`);
    const star = await screen.findByRole('button', { name: 'Favorito' });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(star);
    expect(star).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(star);

    expect(star).toHaveAttribute('aria-pressed', 'false');
    const path = `/foods/${LOMO_SALTADO.id}/favorite`;
    await waitFor(() => expect(sentBodies(fetchMock, 'DELETE', path)).toHaveLength(1));
    expect(sentBodies(fetchMock, 'PUT', path)).toHaveLength(1);
    expect(screen.queryByText('Creado por ti')).not.toBeInTheDocument();
  });

  it('takes the star back if the favorite is not saved', async () => {
    mockFetch((url) =>
      url.pathname.endsWith('/favorite')
        ? errorResponse(500, 'internal_error', 'Algo salió mal de nuestro lado.')
        : undefined,
    );
    renderApp(`/alimentos/${LOMO_SALTADO.id}`);
    const star = await screen.findByRole('button', { name: 'Favorito' });

    fireEvent.click(star);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se guardó el favorito. Algo salió mal de nuestro lado.',
    );
    expect(star).toHaveAttribute('aria-pressed', 'false');
  });

  it('deletes a food of your own and brings it back with "Deshacer"', async () => {
    const fetchMock = mockFetch(createFoodsApi({ foods: [...FOODS, MI_WHEY] }).handler);
    const router = renderApp(`/alimentos/${MI_WHEY.id}`);
    expect(await screen.findByText('Creado por ti')).toBeInTheDocument();
    expect(screen.getByText('Valores de tu etiqueta')).toBeInTheDocument();

    press('Eliminar');

    expect(await findTitle('Agregar')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/agregar');
    expect(screen.getByText('Alimento eliminado')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'DELETE', `/foods/${MI_WHEY.id}`)).toHaveLength(1);

    press('Deshacer');

    expect(await screen.findByText('Alimento restaurado')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', `/foods/${MI_WHEY.id}/restore`)).toHaveLength(1);
    const mine = await screen.findByRole('region', { name: 'Creados por ti' });
    expect(within(mine).getByRole('button', { name: /Mi whey/ })).toBeInTheDocument();
  });

  it('an archived food of your own cannot be edited, added or marked', async () => {
    mockFetch(createFoodsApi({ foods: [{ ...MI_WHEY, is_archived: true }] }).handler);
    renderApp(`/alimentos/${MI_WHEY.id}`);

    expect(
      await screen.findByText('Este alimento ya no aparece en la búsqueda.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Creado por ti')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Favorito' })).not.toBeInTheDocument();
  });
});
