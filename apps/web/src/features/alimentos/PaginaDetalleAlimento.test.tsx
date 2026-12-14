import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CERVEZA, LOMO_SALTADO } from '../../test/fakeFoodsApi';
import { mockFetch } from '../../test/mockFetch';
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
});
