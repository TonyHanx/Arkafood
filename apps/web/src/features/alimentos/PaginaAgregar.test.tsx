import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  createFoodsApi,
  FOODS,
  LOMO_SALTADO,
  manyFoods,
  MI_WHEY,
  PAN_FRANCES,
  PECHUGA,
  recentFood,
} from '../../test/fakeFoodsApi';
import { press } from '../../test/forms';
import { mockFetch, searchRequests, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';

function searchInput() {
  return screen.getByRole('searchbox', { name: 'Busca un alimento o plato' });
}

function typeSearch(text: string) {
  fireEvent.change(searchInput(), { target: { value: text } });
}

function filterChip(name: string) {
  return within(screen.getByRole('group', { name: 'Filtros' })).getByRole('button', { name });
}

async function results() {
  const list = await screen.findByRole('list', { name: 'Resultados' });
  return within(list).getAllByRole('button');
}

describe('PaginaAgregar', () => {
  it('shows the catalog while the search is empty', async () => {
    const fetchMock = mockFetch();
    renderApp('/agregar');

    expect(await screen.findByText('3 alimentos')).toBeInTheDocument();
    expect(searchInput()).toHaveFocus();
    expect(searchRequests(fetchMock)[0]?.has('q')).toBe(false);
    expect(await results()).toHaveLength(FOODS.length);
  });

  it('searches as you type and shows protein and kcal per serving', async () => {
    const fetchMock = mockFetch();
    const router = renderApp('/agregar');
    await screen.findByText('3 alimentos');

    typeSearch('lomo');

    expect(await screen.findByText('1 resultado para «lomo»')).toBeInTheDocument();
    const [lomo] = await results();
    expect(lomo).toHaveTextContent('Lomo saltado con arroz y papas fritas');
    expect(lomo).toHaveTextContent('46.4 g de proteína en 1 plato');
    expect(lomo).toHaveTextContent('1,042 kcal');
    expect(searchRequests(fetchMock).at(-1)?.get('q')).toBe('lomo');
    expect(router.state.location.search).toBe('?q=lomo');
  });

  it('marks high-protein foods with a text badge', async () => {
    mockFetch();
    renderApp('/agregar?q=pechuga');

    const [pechuga] = await results();
    expect(pechuga).toHaveTextContent('Alto en proteína');
    expect(pechuga).toHaveTextContent('33.8 g de proteína en 1 filete');
  });

  it('filters by category and high protein, and a second tap removes the filter', async () => {
    const fetchMock = mockFetch();
    const router = renderApp('/agregar');
    await screen.findByText('3 alimentos');

    fireEvent.click(filterChip('Bebidas'));
    expect(await screen.findByText('1 alimento')).toBeInTheDocument();
    expect(filterChip('Bebidas')).toHaveAttribute('aria-pressed', 'true');
    expect(searchRequests(fetchMock).at(-1)?.get('category')).toBe('bebidas');
    expect(router.state.location.search).toBe('?categoria=bebidas');

    fireEvent.click(filterChip('Bebidas'));
    fireEvent.click(filterChip('Alto en proteína'));
    expect(await screen.findByText('1 alimento')).toBeInTheDocument();
    expect(filterChip('Bebidas')).toHaveAttribute('aria-pressed', 'false');
    expect(filterChip('Alto en proteína')).toHaveAttribute('aria-pressed', 'true');
    const lastRequest = searchRequests(fetchMock).at(-1);
    expect(lastRequest?.get('high_protein')).toBe('true');
    expect(lastRequest?.has('category')).toBe(false);
  });

  it('explains an empty search and clears the filters', async () => {
    mockFetch();
    renderApp('/agregar?q=pechuga&categoria=bebidas&proteina=alta');

    expect(
      await screen.findByText(
        'No encontramos «pechuga». Revisa cómo se escribe o crea el alimento.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }));

    expect(await screen.findByText('1 resultado para «pechuga»')).toBeInTheDocument();
    expect(filterChip('Bebidas')).toHaveAttribute('aria-pressed', 'false');
    expect(filterChip('Alto en proteína')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the network error and retries', async () => {
    let failSearch = true;
    mockFetch((url) => {
      if (url.pathname === '/api/v1/foods' && failSearch) {
        throw new TypeError('Failed to fetch');
      }
      return undefined;
    });
    renderApp('/agregar');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.',
    );

    failSearch = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('3 alimentos')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('loads the next page with "Mostrar más alimentos"', async () => {
    const fetchMock = mockFetch(createFoodsApi({ foods: manyFoods(25) }).handler);
    renderApp('/agregar');

    expect(await results()).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar más alimentos' }));

    expect(await screen.findByText('Bebida de prueba 25')).toBeInTheDocument();
    expect(await results()).toHaveLength(25);
    expect(searchRequests(fetchMock).at(-1)?.get('offset')).toBe('20');
    expect(screen.queryByRole('button', { name: 'Mostrar más alimentos' })).not.toBeInTheDocument();
  });

  it('comes back from a food to the same search', async () => {
    mockFetch();
    renderApp('/agregar?q=lomo&categoria=platos_fondo');

    fireEvent.click(await screen.findByRole('button', { name: /Lomo saltado/ }));
    fireEvent.click(screen.getByRole('link', { name: 'Ver detalle' }));
    await screen.findByRole('heading', { level: 1, name: 'Lomo saltado con arroz y papas fritas' });
    fireEvent.click(screen.getByRole('link', { name: 'Volver a la búsqueda' }));

    expect(await screen.findByText('1 resultado para «lomo»')).toBeInTheDocument();
    expect(searchInput()).toHaveValue('lomo');
    expect(filterChip('Platos de fondo')).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows your recent, favorite and own foods while the search is empty', async () => {
    const foodsApi = createFoodsApi({
      foods: [...FOODS, PAN_FRANCES, { ...PECHUGA, is_favorite: true }, MI_WHEY],
      recent: [
        recentFood(PAN_FRANCES, {
          quantity_g: 60,
          servings: 2,
          serving_label: '1 unidad',
          serving_g: 30,
        }),
        recentFood(LOMO_SALTADO, {
          quantity_g: 300,
          servings: null,
          serving_label: '1 plato',
          serving_g: 598,
        }),
      ],
    });
    mockFetch(foodsApi.handler);
    renderApp('/agregar');

    const recent = within(await screen.findByRole('region', { name: 'Recientes' }));
    const [pan, lomo] = recent.getAllByRole('button');
    expect(pan).toHaveTextContent('Pan francés');
    expect(pan).toHaveTextContent('La última vez: 2 × 1 unidad');
    expect(pan).toHaveTextContent('176 kcal');
    expect(lomo).toHaveTextContent('La última vez: 300 g');
    expect(lomo).toHaveTextContent('523 kcal');
    const favorites = within(screen.getByRole('region', { name: 'Favoritos' }));
    expect(favorites.getByRole('button')).toHaveTextContent('Pechuga de pollo');
    const mine = within(await screen.findByRole('region', { name: 'Creados por ti' }));
    expect(mine.getByRole('button')).toHaveTextContent('Mi whey');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Todos los alimentos' }),
    ).toBeInTheDocument();

    typeSearch('p');
    expect(screen.queryByRole('region', { name: 'Recientes' })).not.toBeInTheDocument();
    typeSearch('');
    expect(await screen.findByRole('region', { name: 'Recientes' })).toBeInTheDocument();
    fireEvent.click(filterChip('Bebidas'));
    expect(screen.queryByRole('region', { name: 'Favoritos' })).not.toBeInTheDocument();
  });

  it('adds a recent food with the amount of the last time', async () => {
    const fetchMock = mockFetch(
      createFoodsApi({
        recent: [
          recentFood(PAN_FRANCES, {
            quantity_g: 60,
            servings: 2,
            serving_label: '1 unidad',
            serving_g: 30,
          }),
        ],
      }).handler,
    );
    renderApp('/agregar?comida=desayuno');
    const recent = within(await screen.findByRole('region', { name: 'Recientes' }));

    fireEvent.click(recent.getByRole('button', { name: /Pan francés/ }));
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByLabelText('Número de porciones')).toHaveValue('2');
    press('Agregar a desayuno');

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/diary/entries')).toEqual([
        expect.objectContaining({ food_id: PAN_FRANCES.id, meal: 'breakfast', servings: 2 }),
      ]),
    );
  });

  it('shows five of a list and the rest on demand', async () => {
    const favorites = manyFoods(7).map((food) => ({ ...food, is_favorite: true }));
    mockFetch(createFoodsApi({ foods: favorites }).handler);
    renderApp('/agregar');
    const list = within(await screen.findByRole('region', { name: 'Favoritos' }));
    expect(list.getAllByRole('listitem')).toHaveLength(5);

    fireEvent.click(list.getByRole('button', { name: 'Ver los 7' }));

    expect(list.getAllByRole('listitem')).toHaveLength(7);
    expect(list.getByRole('button', { name: 'Ver menos' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('offers to create a food from the title and from an empty search', async () => {
    mockFetch();
    renderApp('/agregar?q=whey');

    expect(await screen.findByRole('link', { name: 'Crear alimento' })).toHaveAttribute(
      'href',
      '/alimentos/nuevo',
    );
    expect(await screen.findByRole('link', { name: 'Crear «whey»' })).toHaveAttribute(
      'href',
      '/alimentos/nuevo?nombre=whey',
    );
    expect(screen.queryByRole('button', { name: 'Quitar filtros' })).not.toBeInTheDocument();
  });

  it('only offers to create a food when something was typed', async () => {
    mockFetch();
    renderApp('/agregar?categoria=suplementos');

    expect(await screen.findByText('No hay alimentos con estos filtros.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar filtros' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Crear «/ })).not.toBeInTheDocument();
  });
});
