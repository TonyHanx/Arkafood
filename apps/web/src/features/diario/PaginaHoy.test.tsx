import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDiaryApi, PAN_ENTRY, SPEC_DAY } from '../../test/fakeDiaryApi';
import { choose, fill, findTitle, press } from '../../test/forms';
import { type FetchHandler, mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse, jsonResponse } from '../../test/responses';

const TODAY = '2026-09-24';
const YESTERDAY = '2026-09-23';
const SERVER_ERROR = 'Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento.';
const PAN_PATH = `/diary/entries/${PAN_ENTRY.id}`;

beforeEach(() => {
  // Noon in Lima. Only the date is fake: timers keep running.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-24T17:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

/** A diary that can stop working, to see what happens to a change that fails. */
function specDiary() {
  const respond = createDiaryApi(TODAY, SPEC_DAY);
  const server = { isDown: false };
  const handler: FetchHandler = (url, request) =>
    server.isDown && url.pathname.startsWith('/api/v1/diary')
      ? errorResponse(500, 'internal_error', SERVER_ERROR)
      : respond(url, request);
  return { server, fetchMock: mockFetch(handler) };
}

async function openToday() {
  renderApp('/');
  await screen.findByRole('region', { name: 'Resumen del día' });
}

function meal(name: string) {
  return within(screen.getByRole('region', { name: new RegExp(`^${name}`) }));
}

/** Every meal with its kcal, as the headings read. */
function mealHeadings() {
  return screen
    .getAllByRole('heading', { level: 2 })
    .filter(({ id }) => id.startsWith('comida-'))
    .map((heading) => heading.textContent);
}

/** What a screen reader reads: the text without the parts hidden from it. */
function spokenText(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent;
}

function summaryMacros() {
  const summary = screen.getByRole('region', { name: 'Resumen del día' });
  return within(summary).getAllByRole('listitem');
}

function openEntry(name: RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
  return within(screen.getByRole('dialog'));
}

describe('PaginaHoy', () => {
  it('shows the day of the spec example', async () => {
    specDiary();
    await openToday();

    expect(await findTitle('Jueves 24 de setiembre')).toBeInTheDocument();
    expect(
      screen.getByText('Te quedan 1,964 kcal. Llevas 1,316 de 3,280 kcal.'),
    ).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Resumen del día' });
    expect(within(summary).getByText('1,964')).toBeInTheDocument();
    expect(within(summary).getByText('kcal restantes')).toBeInTheDocument();
    expect(summaryMacros().map(spokenText)).toEqual([
      'Proteína: 59 de 135 g',
      'Carbohidratos: 144 de 480 g',
      'Grasa: 55 de 91 g',
    ]);
    expect(within(summaryMacros()[0]!).getByText('59')).toBeInTheDocument();
    expect(within(summaryMacros()[0]!).getByText('de 135 g')).toBeInTheDocument();
    expect(within(summary).getByText('Fibra: 9.2 g de 46 g')).toBeInTheDocument();
    expect(within(summary).queryByText(/Alcohol/)).not.toBeInTheDocument();
  });

  it('lists the five meals with their subtotals and entries', async () => {
    specDiary();
    await openToday();

    expect(mealHeadings()).toEqual([
      'Desayuno274 kcal',
      'Media mañana—',
      'Almuerzo1,042 kcal',
      'Lonche—',
      'Cena—',
    ]);
    expect(meal('Desayuno').getByRole('button', { name: /Pan francés/ })).toHaveTextContent(
      'Pan francés × 2176 kcal',
    );
    expect(meal('Desayuno').getByRole('button', { name: /Huevo/ })).toHaveTextContent(
      'Huevo frito 98 kcal',
    );
  });

  it('invites to fill an empty meal', async () => {
    specDiary();
    await openToday();

    expect(meal('Cena').getByText('Aún no registras tu cena.')).toBeInTheDocument();
    expect(meal('Cena').getByRole('link', { name: 'Agregar a cena' })).toHaveAttribute(
      'href',
      '/agregar?comida=cena',
    );
  });

  it('says it plainly when the day goes over the target', async () => {
    const over = { ...PAN_ENTRY, kcal: 3460 };
    mockFetch(createDiaryApi(TODAY, [{ meal: 'lunch', entry: over }]));
    await openToday();

    expect(
      screen.getByText('Te pasaste por 180 kcal. Llevas 3,460 de 3,280 kcal.'),
    ).toBeInTheDocument();
    // 5.5 % past the target: the dial keeps its colors.
    expect(screen.getByText('+180')).not.toHaveClass('text-warning');
    expect(screen.getByText('kcal de más')).not.toHaveClass('text-warning');
  });

  it('turns the excess amber past 10 % over the target', async () => {
    const over = { ...PAN_ENTRY, kcal: 3700 };
    mockFetch(createDiaryApi(TODAY, [{ meal: 'lunch', entry: over }]));
    await openToday();

    expect(
      screen.getByText('Te pasaste por 420 kcal. Llevas 3,700 de 3,280 kcal.'),
    ).toBeInTheDocument();
    expect(screen.getByText('+420')).toHaveClass('text-warning');
    expect(screen.getByText('kcal de más')).toHaveClass('text-warning');
  });

  it('marks protein as met and shows how far past a limit a macro went', async () => {
    const big = { ...PAN_ENTRY, protein_g: 140.4, carbs_g: 520, fat_g: 147.8 };
    mockFetch(createDiaryApi(TODAY, [{ meal: 'lunch', entry: big }]));
    await openToday();

    expect(summaryMacros().map(spokenText)).toEqual([
      'Proteína: 140 de 135 g, meta cumplida',
      'Carbohidratos: 520 de 480 g, 40 g de más',
      'Grasa: 148 de 91 g, 57 g de más',
    ]);
    const [protein, carbs, fat] = summaryMacros();
    expect(within(protein!).getByText('Cumplida')).not.toHaveClass('text-warning');
    // 8 % past the carbs keeps the colors of the dial; 62 % past the fat turns amber.
    expect(within(carbs!).getByText('+40 g')).not.toHaveClass('text-warning');
    expect(within(fat!).getByText('+57 g')).toHaveClass('text-warning');
  });

  it('reads a goal reached exactly, and a limit passed by less than what shows', async () => {
    const edge = { ...PAN_ENTRY, kcal: 3280, protein_g: 135, carbs_g: 100, fat_g: 91.4 };
    mockFetch(createDiaryApi(TODAY, [{ meal: 'lunch', entry: edge }]));
    await openToday();

    expect(screen.getByText('Te quedan 0 kcal. Llevas 3,280 de 3,280 kcal.')).toBeInTheDocument();
    expect(screen.getByText('kcal restantes')).toBeInTheDocument();
    expect(screen.queryByText('kcal de más')).not.toBeInTheDocument();
    expect(summaryMacros().map(spokenText)).toEqual([
      'Proteína: 135 de 135 g, meta cumplida',
      'Carbohidratos: 100 de 480 g',
      'Grasa: 91 de 91 g',
    ]);
  });

  it('never rounds a figure up to a goal it has not reached', async () => {
    const close = {
      ...PAN_ENTRY,
      kcal: 3279.6,
      protein_g: 134.6,
      carbs_g: 479.5,
      fat_g: 90.6,
    };
    mockFetch(createDiaryApi(TODAY, [{ meal: 'lunch', entry: close }]));
    await openToday();

    expect(screen.getByText('Te quedan 1 kcal. Llevas 3,279 de 3,280 kcal.')).toBeInTheDocument();
    expect(screen.getByText('kcal restantes')).toBeInTheDocument();
    // 134.6 g would round to 135, but protein is met from 135 g, as Progreso counts it.
    expect(summaryMacros().map(spokenText)).toEqual([
      'Proteína: 134 de 135 g',
      'Carbohidratos: 479 de 480 g',
      'Grasa: 90 de 91 g',
    ]);
    const [protein] = summaryMacros();
    expect(within(protein!).getByText('134')).toBeInTheDocument();
    expect(within(protein!).getByText('de 135 g')).toBeInTheDocument();
    expect(screen.queryByText('Cumplida')).not.toBeInTheDocument();
  });

  it('shows what was eaten on a day without targets', async () => {
    const respond = createDiaryApi(TODAY, SPEC_DAY);
    mockFetch(async (url, request) => {
      const response = await respond(url, request);
      if (url.pathname !== `/api/v1/diary/${TODAY}` || !response) {
        return response;
      }
      const day = (await response.json()) as object;
      return jsonResponse({ ...day, targets: null, remaining: null });
    });
    await openToday();

    expect(screen.getByText('Llevas 1,316 kcal.')).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Resumen del día' });
    expect(within(summary).getByText('1,316')).toBeInTheDocument();
    expect(within(summary).queryByRole('listitem')).not.toBeInTheDocument();
    expect(within(summary).getByText('Fibra: 9.2 g')).toBeInTheDocument();
  });

  it('shows the error of the API and retries', async () => {
    const { server } = specDiary();
    server.isDown = true;
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(SERVER_ERROR);

    server.isDown = false;
    press('Reintentar');
    expect(await screen.findByText('1,964')).toBeInTheDocument();
  });
});

describe('the protein of the day', () => {
  function protein(name = 'Tu proteína de hoy') {
    return within(screen.getByRole('region', { name }));
  }

  function rows(name?: string) {
    return protein(name)
      .getAllByRole('listitem')
      .map((row) => row.textContent);
  }

  const SPEC_ROWS = [
    '70 % animal (41.6 g)',
    '30 % vegetal (17.5 g)',
    'Lomo saltado con arroz y papas fritas46.4 g',
    'Huevo frito6.8 g',
    'Pan francés5.9 g',
    'Desayuno12.7 g',
    'Almuerzo46.4 g',
  ];

  it('shows where it comes from and how it is spread, like the spec example', async () => {
    specDiary();
    await openToday();

    expect(rows()).toEqual(SPEC_ROWS);
    expect(
      protein().getByText('La marca es una guía: unos 30 g en desayuno, almuerzo y cena.'),
    ).toBeInTheDocument();
  });

  it('follows a change before the API answers, and goes back if it fails', async () => {
    let fail = () => {};
    const respond = createDiaryApi(TODAY, SPEC_DAY);
    mockFetch((url, request) =>
      request.method === 'DELETE'
        ? new Promise<Response>((resolve) => {
            fail = () => resolve(errorResponse(500, 'internal_error', SERVER_ERROR));
          })
        : respond(url, request),
    );
    await openToday();
    openEntry(/Huevo frito/);

    press('Eliminar registro');
    await waitFor(() =>
      expect(rows()).toEqual([
        '66 % animal (34.8 g)',
        '34 % vegetal (17.5 g)',
        'Lomo saltado con arroz y papas fritas46.4 g',
        'Pan francés5.9 g',
        'Desayuno5.9 g',
        'Almuerzo46.4 g',
      ]),
    );

    fail();
    await waitFor(() => expect(rows()).toEqual(SPEC_ROWS));
  });

  it('adds up the same food and shows only the three that gave the most', async () => {
    mockFetch(
      createDiaryApi(TODAY, [
        ...SPEC_DAY,
        { meal: 'dinner', entry: { ...PAN_ENTRY, id: 'entry-pan-2', protein_g: 2.97 } },
        { meal: 'dinner', entry: { ...PAN_ENTRY, id: 'x', food_id: 'x', food_name: 'Té' } },
      ]),
    );
    await openToday();

    expect(rows().slice(2, 5)).toEqual([
      'Lomo saltado con arroz y papas fritas46.4 g',
      'Pan francés8.9 g',
      'Huevo frito6.8 g',
    ]);
    expect(rows()).not.toContain('Té5.9 g');
  });

  it('scales the animal share of an edited entry before the API answers', async () => {
    const respond = createDiaryApi(TODAY, SPEC_DAY);
    mockFetch((url, request) =>
      request.method === 'PATCH' ? new Promise<Response>(() => {}) : respond(url, request),
    );
    await openToday();
    openEntry(/Huevo frito/);

    press('Media porción más');
    press('Media porción más');
    press('Guardar cambios');

    await waitFor(() => expect(rows()).toContain('Huevo frito13.6 g'));
    expect(rows().slice(0, 2)).toEqual(['73 % animal (48.4 g)', '27 % vegetal (17.5 g)']);
  });

  it('leaves the guide out when there are only snacks', async () => {
    mockFetch(createDiaryApi(TODAY, [{ meal: 'afternoon_snack', entry: PAN_ENTRY }]));
    await openToday();

    expect(rows()).toContain('Lonche5.9 g');
    expect(protein().queryByText(/guía/)).not.toBeInTheDocument();
  });

  it('is not there on a day without protein', async () => {
    mockFetch();
    await openToday();

    expect(screen.queryByRole('region', { name: /proteína/ })).not.toBeInTheDocument();
  });

  it('changes its title on other days', async () => {
    mockFetch(createDiaryApi('2026-09-23', SPEC_DAY));
    renderApp('/?fecha=2026-09-23');
    await screen.findByText('1,964');

    expect(rows('Tu proteína del día')).toEqual(SPEC_ROWS);
  });
});

describe('moving between days', () => {
  it('goes back a day, offers today again and never goes to the future', async () => {
    specDiary();
    const router = renderApp('/');
    await screen.findByText('1,964');
    expect(screen.queryByRole('link', { name: 'Ir a hoy' })).not.toBeInTheDocument();

    press('Día siguiente');
    expect(router.state.location.search).toBe('');

    press('Día anterior');
    expect(await findTitle('Miércoles 23 de setiembre')).toBeInTheDocument();
    expect(await screen.findByText('3,280')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?fecha=2026-09-23');
    expect(meal('Cena').getByRole('link', { name: 'Agregar a cena' })).toHaveAttribute(
      'href',
      '/agregar?comida=cena&fecha=2026-09-23',
    );

    fireEvent.click(screen.getByRole('link', { name: 'Ir a hoy' }));
    expect(await findTitle('Jueves 24 de setiembre')).toBeInTheDocument();
  });

  it('opens the day chosen in the calendar', async () => {
    specDiary();
    renderApp('/');
    await screen.findByText('1,964');

    fireEvent.change(screen.getByLabelText('Elegir otro día'), { target: { value: '2026-08-31' } });

    expect(await findTitle('Lunes 31 de agosto')).toBeInTheDocument();
  });

  it.each(['2026-09-25', '2026-02-30', 'ayer'])('opens today for ?fecha=%s', async (date) => {
    specDiary();
    renderApp(`/?fecha=${date}`);

    expect(await findTitle('Jueves 24 de setiembre')).toBeInTheDocument();
  });

  it('changes the day at midnight in Lima while the app is open', async () => {
    specDiary();
    vi.setSystemTime(new Date('2026-09-25T04:59:00Z'));
    renderApp('/');
    // Once everything has loaded, nothing else renders the page again.
    await screen.findByText('1,964');
    expect(await findTitle('Jueves 24 de setiembre')).toBeInTheDocument();

    vi.setSystemTime(new Date('2026-09-25T05:00:00Z'));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await findTitle('Viernes 25 de setiembre')).toBeInTheDocument();
  });
});

describe('editing an entry', () => {
  it('previews three panes instead of two and saves them', async () => {
    const { fetchMock } = specDiary();
    await openToday();
    const sheet = openEntry(/Pan francés/);
    expect(sheet.getByRole('heading', { name: 'Pan francés' })).toBeInTheDocument();
    expect(sheet.getByText('1 unidad (30 g)')).toBeInTheDocument();
    expect(sheet.getByRole('status')).toHaveTextContent('176 kcal');

    press('Media porción más');
    press('Media porción más');
    expect(sheet.getByLabelText('Número de porciones')).toHaveValue('3');
    expect(sheet.getByRole('status')).toHaveTextContent('264 kcal');
    press('Guardar cambios');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Pan francés × 3/ })).toHaveTextContent(
      '264 kcal',
    );
    expect(mealHeadings()[0]).toBe('Desayuno362 kcal');
    expect(await screen.findByText('1,876')).toBeInTheDocument();
    expect(screen.getByText('Cambios guardados')).toBeInTheDocument();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', PAN_PATH)).toEqual([{ servings: 3 }]),
    );
  });

  it('switches to grams without losing the quantity', async () => {
    const { fetchMock } = specDiary();
    await openToday();
    const sheet = openEntry(/Pan francés/);

    choose('Gramos');
    expect(sheet.getByLabelText('Cantidad en gramos')).toHaveValue('60');
    fill('Cantidad en gramos', '45');
    expect(sheet.getByRole('status')).toHaveTextContent('132 kcal');
    press('Guardar cambios');

    expect(await screen.findByRole('button', { name: /Pan francés \(45 g\)/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', PAN_PATH)).toEqual([{ quantity_g: 45 }]),
    );
  });

  it('moves an entry to another meal and updates both subtotals', async () => {
    const { fetchMock } = specDiary();
    await openToday();
    openEntry(/Pan francés/);

    fill('Tiempo de comida', 'lunch');
    press('Guardar cambios');

    await waitFor(() =>
      expect(mealHeadings()).toEqual([
        'Desayuno98 kcal',
        'Media mañana—',
        'Almuerzo1,218 kcal',
        'Lonche—',
        'Cena—',
      ]),
    );
    expect(screen.getByText('1,964')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Almuerzo/ })).toHaveFocus();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', PAN_PATH)).toEqual([{ meal: 'lunch' }]),
    );
  });

  it('sends nothing when nothing changed', async () => {
    const { fetchMock } = specDiary();
    await openToday();
    openEntry(/Pan francés/);

    press('Guardar cambios');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Cambios guardados')).not.toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PATCH', PAN_PATH)).toEqual([]);
  });

  it('explains a quantity that cannot be saved', async () => {
    specDiary();
    await openToday();
    const sheet = openEntry(/Pan francés/);

    fill('Número de porciones', '');
    expect(sheet.getByRole('status')).toHaveTextContent('— kcal');
    press('Guardar cambios');

    expect(sheet.getByLabelText('Número de porciones')).toHaveAccessibleDescription(
      'Este campo es obligatorio.',
    );
    fill('Número de porciones', '200');
    expect(sheet.getByText('La cantidad debe estar entre 0.1 y 5,000 g.')).toBeInTheDocument();
  });

  it('takes the change back when the API fails, and retries it', async () => {
    const { server } = specDiary();
    await openToday();
    server.isDown = true;
    openEntry(/Pan francés/);
    press('2 porciones');
    press('Media porción más');
    press('Guardar cambios');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `No se guardaron los cambios. ${SERVER_ERROR}`,
    );
    expect(mealHeadings()[0]).toBe('Desayuno274 kcal');
    expect(screen.getByRole('button', { name: /Pan francés × 2/ })).toBeInTheDocument();

    server.isDown = false;
    press('Reintentar');
    expect(await screen.findByRole('button', { name: /Pan francés × 2.5/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('deleting an entry', () => {
  it('shows the change before the API answers', async () => {
    const respond = createDiaryApi(TODAY, SPEC_DAY);
    mockFetch((url, request) =>
      request.method === 'DELETE' ? new Promise<Response>(() => {}) : respond(url, request),
    );
    await openToday();
    openEntry(/Pan francés/);

    press('Eliminar registro');

    expect(await screen.findByText('2,140')).toBeInTheDocument();
    expect(mealHeadings()[0]).toBe('Desayuno98 kcal');
  });

  it('deletes at once and restores the same day with "Deshacer"', async () => {
    const { fetchMock } = specDiary();
    await openToday();
    openEntry(/Pan francés/);

    press('Eliminar registro');

    expect(await screen.findByText('2,140')).toBeInTheDocument();
    expect(mealHeadings()[0]).toBe('Desayuno98 kcal');
    expect(screen.getByRole('heading', { name: /^Desayuno/ })).toHaveFocus();
    expect(screen.getByText('Registro eliminado')).toBeInTheDocument();
    // The entry is already deleted in the server, long before the notice goes away.
    await waitFor(() => expect(sentBodies(fetchMock, 'DELETE', PAN_PATH)).toHaveLength(1));

    press('Deshacer');

    expect(await screen.findByText('1,964')).toBeInTheDocument();
    expect(screen.getByText('Registro restaurado')).toBeInTheDocument();
    expect(
      meal('Desayuno')
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Pan francés × 2176 kcal', 'Huevo frito 98 kcal']);
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', `${PAN_PATH}/restore`)).toHaveLength(1),
    );
  });

  it('brings the entry back when the API fails', async () => {
    const { server } = specDiary();
    await openToday();
    server.isDown = true;
    openEntry(/Pan francés/);

    press('Eliminar registro');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `No se eliminó el registro. ${SERVER_ERROR}`,
    );
    expect(mealHeadings()[0]).toBe('Desayuno274 kcal');
    expect(screen.getByText('1,964')).toBeInTheDocument();
  });
});

describe('copying the day before', () => {
  const yesterdaySpec = SPEC_DAY.map((item) => ({ ...item, date: YESTERDAY }));
  const breakfastRows = ['Pan francés × 2176 kcal', 'Huevo frito 98 kcal'];

  function rows(name: string) {
    return meal(name)
      .queryAllByRole('listitem')
      .map((row) => row.textContent);
  }

  it('repeats yesterday\'s breakfast in one tap and takes it back with "Deshacer"', async () => {
    const fetchMock = mockFetch(createDiaryApi(TODAY, yesterdaySpec));
    await openToday();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Repetir el desayuno de ayer (274 kcal)' }),
    );

    await waitFor(() => expect(rows('Desayuno')).toEqual(breakfastRows));
    expect(screen.getByRole('heading', { name: /^Desayuno/ })).toHaveFocus();
    expect(screen.getByText('Desayuno copiado')).toBeInTheDocument();
    expect(
      meal('Almuerzo').getByRole('button', { name: 'Repetir el almuerzo de ayer (1,042 kcal)' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Copiar todo/ })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', `/diary/${TODAY}/copy`)).toEqual([
        { from_date: YESTERDAY, meal: 'breakfast' },
      ]),
    );

    press('Deshacer');

    expect(await screen.findByText('Copia deshecha')).toBeInTheDocument();
    expect(rows('Desayuno')).toEqual([]);
    await waitFor(() =>
      expect(
        ['entry-4', 'entry-5'].map(
          (id) => sentBodies(fetchMock, 'DELETE', `/diary/entries/${id}`).length,
        ),
      ).toEqual([1, 1]),
    );
    expect(
      await screen.findByRole('button', { name: 'Repetir el desayuno de ayer (274 kcal)' }),
    ).toBeInTheDocument();
  });

  it('copies the whole day while today is empty', async () => {
    const fetchMock = mockFetch(createDiaryApi(TODAY, yesterdaySpec));
    await openToday();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Copiar todo el día de ayer (1,316 kcal)' }),
    );

    await waitFor(() => expect(rows('Desayuno')).toEqual(breakfastRows));
    expect(rows('Almuerzo')).toEqual(['Lomo saltado con arroz y papas fritas 1,042 kcal']);
    expect(screen.getByText('Día copiado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Copiar todo/ })).not.toBeInTheDocument();
    expect(await screen.findByText('1,964')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'POST', `/diary/${TODAY}/copy`)).toEqual([
      { from_date: YESTERDAY },
    ]);
  });

  it('copies from the day before the one on screen', async () => {
    mockFetch(
      createDiaryApi(
        TODAY,
        SPEC_DAY.map((item) => ({ ...item, date: '2026-09-22' })),
      ),
    );
    renderApp(`/?fecha=${YESTERDAY}`);

    expect(
      await screen.findByRole('button', {
        name: 'Repetir el desayuno del día anterior (274 kcal)',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copiar todo el día anterior (1,316 kcal)' }),
    ).toBeInTheDocument();
  });

  it('offers nothing to repeat when the day before is empty', async () => {
    mockFetch(createDiaryApi(TODAY, SPEC_DAY));
    await openToday();
    await screen.findByText('1,964');

    expect(screen.queryByRole('button', { name: /^Repetir/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Copiar todo/ })).not.toBeInTheDocument();
  });

  it('takes the copy back when the API fails', async () => {
    const respond = createDiaryApi(TODAY, yesterdaySpec);
    let copyFailed = false;
    mockFetch((url, request) => {
      if (url.pathname.endsWith('/copy')) {
        copyFailed = true;
        return errorResponse(500, 'internal_error', SERVER_ERROR);
      }
      // After the failure the day does not load again: only the screen can take the copy back.
      if (copyFailed && url.pathname === `/api/v1/diary/${TODAY}`) {
        return new Promise<Response>(() => {});
      }
      return respond(url, request);
    });
    await openToday();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Repetir el desayuno de ayer (274 kcal)' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `No se copió el desayuno. ${SERVER_ERROR}`,
    );
    expect(rows('Desayuno')).toEqual([]);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('does not offer to save a meal with entries still on their way', async () => {
    const respond = createDiaryApi(TODAY, yesterdaySpec);
    mockFetch((url, request) =>
      url.pathname.endsWith('/copy') ? new Promise<Response>(() => {}) : respond(url, request),
    );
    await openToday();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Repetir el desayuno de ayer (274 kcal)' }),
    );

    await waitFor(() => expect(rows('Desayuno')).toEqual(breakfastRows));
    expect(meal('Desayuno').queryByRole('button', { name: 'Guardar esta comida' })).toBeNull();
  });
});
