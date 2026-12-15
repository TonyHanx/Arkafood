import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CASE_A_TARGETS, MEMBER } from '../../test/fakeAccountApi';
import { createProgressApi } from '../../test/fakeProgressApi';
import { fill, findTitle, press } from '../../test/forms';
import { type FetchHandler, mockFetch, sentBodies } from '../../test/mockFetch';
import { renderApp } from '../../test/renderApp';
import { errorResponse, jsonResponse } from '../../test/responses';

const TODAY = '2026-09-24';
const SERVER_ERROR = 'Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento.';
const WEEK_OF_WEIGHTS = { '2026-09-18': 76, '2026-09-21': 75, '2026-09-23': 74.5 };

// Recharts takes about a second to load, which would come out of the time of some test.
beforeAll(() => Promise.all([import('./GraficoPeso'), import('./GraficoConsumo')]));

beforeEach(() => {
  // Noon in Lima. Only the date is fake: timers keep running.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-24T17:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Options = Parameters<typeof createProgressApi>[0];

/** Opens the screen against an API that the test can stop, by the start of its paths. */
function openProgress(options: Options = {}, extraHandler: FetchHandler = () => undefined) {
  const { handler, server } = createProgressApi(options);
  const down = new Set<string>();
  const fetchMock = mockFetch((url, request) => {
    const path = url.pathname.replace('/api/v1', '');
    return [...down].some((start) => path.startsWith(start))
      ? errorResponse(500, 'internal_error', SERVER_ERROR)
      : (extraHandler(url, request) ?? handler(url, request));
  });
  const router = renderApp('/progreso');
  return { fetchMock, server, down, router };
}

function findSection(name: string) {
  return screen.findByRole('region', { name });
}

async function weightSection() {
  return within(await findSection('Tu peso'));
}

async function openTodaySheet() {
  const button = await screen.findByRole('button', { name: /(Registrar|Corregir) peso de hoy/ });
  button.focus();
  fireEvent.click(button);
  return within(screen.getByRole('dialog'));
}

async function openWeight(row: RegExp) {
  const list = within(await findSection('Últimos pesos'));
  fireEvent.click(list.getByRole('button', { name: row }));
  return within(screen.getByRole('dialog'));
}

/** The rows of the table below a chart, with each cell apart. */
function tableRows(name: string): string[] {
  const table = screen.getByRole('table', { name, hidden: true });
  return within(table)
    .getAllByRole('row', { hidden: true })
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent).join(' | '));
}

describe('the weight', () => {
  it('shows the average, the last weight and the trend', async () => {
    openProgress({ weights: WEEK_OF_WEIGHTS });

    expect(await findTitle('Progreso')).toBeInTheDocument();
    const section = await weightSection();
    expect(await section.findByText('Último peso: 74.5 kg, ayer.')).toBeInTheDocument();
    expect(section.getAllByText('75.2 kg')[0]).toBeVisible();
    expect(
      section.getByText('Tu promedio pasó de 76 kg a 75.2 kg en los últimos 30 días.'),
    ).toBeInTheDocument();
    expect(section.getByText(/^Tus metas usan este promedio/)).toBeInTheDocument();
    expect(tableRows('Tu peso')).toEqual([
      '23 set | 74.5 kg | 75.2 kg',
      '21 set | 75 kg | 75.5 kg',
      '18 set | 76 kg | 76 kg',
    ]);
  });

  it('says when the custom targets do not follow the weight', async () => {
    const me = { ...MEMBER, current_targets: { ...CASE_A_TARGETS, is_custom: true } };
    openProgress({ weights: WEEK_OF_WEIGHTS }, (url) =>
      url.pathname === '/api/v1/auth/me' ? jsonResponse(me) : undefined,
    );

    expect(
      await screen.findByText('Personalizaste tus metas, así que tu peso no las cambia.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Tus metas usan este promedio/)).not.toBeInTheDocument();
  });

  it('draws both lines, hidden from screen readers', async () => {
    openProgress({ weights: WEEK_OF_WEIGHTS });

    const section = await findSection('Tu peso');
    const shapes = () =>
      [...section.querySelectorAll('.recharts-line-curve')].map((line) => line.getAttribute('d'));
    await waitFor(() => expect(shapes()).toHaveLength(2));
    for (const shape of shapes()) {
      // One move and a line to each of the other two weights.
      expect(shape).toMatch(/^M[\d.,]+(L[\d.,]+){2}$/);
    }
    expect(shapes()[0]).not.toBe(shapes()[1]);
    expect(section.querySelector('.recharts-surface')?.closest('[aria-hidden]')).not.toBeNull();
    expect(section.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('changes the period without asking again', async () => {
    const { fetchMock } = openProgress({ weights: { '2026-07-20': 78, ...WEEK_OF_WEIGHTS } });
    const section = await weightSection();
    await section.findByText(/en los últimos 30 días/);
    const requests = fetchMock.mock.calls.length;

    fireEvent.click(section.getByRole('radio', { name: '90 días' }));

    expect(
      section.getByText('Tu promedio pasó de 78 kg a 75.2 kg en los últimos 90 días.'),
    ).toBeInTheDocument();
    expect(tableRows('Tu peso')).toHaveLength(4);
    expect(fetchMock.mock.calls).toHaveLength(requests);
  });

  it('counts today as one of the 30 days', async () => {
    openProgress({ weights: { '2026-08-25': 77, '2026-08-26': 76, [TODAY]: 75 } });

    await weightSection().then((section) => section.findByText(/en los últimos 30 días/));
    expect(tableRows('Tu peso').map((row) => row.split(' | ')[0])).toEqual(['Hoy', '26 ago']);
  });

  it('keeps the list when the period has no weights', async () => {
    openProgress({ weights: { '2026-07-20': 78 } });

    expect(await screen.findByText('No hay pesos en los últimos 30 días.')).toBeInTheDocument();
    expect(await findSection('Últimos pesos')).toHaveTextContent('Lunes 20 de julio');
  });

  it('invites to log when there are no recent weights', async () => {
    openProgress();

    expect(await screen.findByText(/^No registraste tu peso/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar peso de hoy' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Últimos pesos' })).not.toBeInTheDocument();
  });

  it('lists the last five and the rest on request', async () => {
    const weights = Object.fromEntries(
      [17, 18, 19, 20, 21, 22].map((day) => [`2026-09-${day}`, 75]),
    );
    openProgress({ weights });
    const list = within(await findSection('Últimos pesos'));

    expect(list.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Martes 22 de setiembre75 kg',
      'Lunes 21 de setiembre75 kg',
      'Domingo 20 de setiembre75 kg',
      'Sábado 19 de setiembre75 kg',
      'Viernes 18 de setiembre75 kg',
    ]);
    press('Ver los 6 de los últimos 90 días');
    expect(list.getAllByRole('listitem')).toHaveLength(6);
    press('Ver menos');
    expect(list.getAllByRole('listitem')).toHaveLength(5);
  });
});

describe('logging a weight', () => {
  it('saves the weight of today and gives the focus back', async () => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    const sheet = await openTodaySheet();

    expect(sheet.getByRole('heading', { name: 'Peso de hoy' })).toBeInTheDocument();
    expect(sheet.getByText('Tu último peso fue 74.5 kg.')).toBeInTheDocument();
    expect(sheet.queryByRole('button', { name: 'Eliminar peso' })).not.toBeInTheDocument();
    fill('Peso (kg)', '74,8');
    press('Registrar peso');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Peso registrado')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', `/weights/${TODAY}`)).toEqual([{ weight_kg: 74.8 }]);
    expect(await screen.findByText('Último peso: 74.8 kg, hoy.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Corregir peso de hoy' })).toHaveFocus();
  });

  it('says the new target only when the API sends one', async () => {
    const { server } = openProgress({ weights: WEEK_OF_WEIGHTS });
    server.newTargetKcal = 3290;
    await openTodaySheet();
    fill('Peso (kg)', '76');
    press('Registrar peso');

    expect(
      await screen.findByText('Peso registrado. Tu meta ahora es 3,290 kcal.'),
    ).toBeInTheDocument();
  });

  it('asks for the profile and the statistics again, because the targets may change', async () => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    const requestsTo = (start: string) =>
      fetchMock.mock.calls.filter(([input]) => input.startsWith(`/api/v1${start}`)).length;
    await openTodaySheet();
    await screen.findByText(/^Aún no hay registros/);
    const before = { me: requestsTo('/auth/me'), daily: requestsTo('/stats/daily') };

    fill('Peso (kg)', '76');
    press('Registrar peso');
    await screen.findByText('Peso registrado');

    await waitFor(() => {
      expect(requestsTo('/auth/me')).toBeGreaterThan(before.me);
      expect(requestsTo('/stats/daily')).toBeGreaterThan(before.daily);
    });
  });

  it('corrects the weight of another day from the list', async () => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    const sheet = await openWeight(/Lunes 21/);

    expect(sheet.getByRole('heading', { name: 'Peso del lunes 21 de setiembre' })).toBeVisible();
    expect(sheet.getByLabelText('Peso (kg)')).toHaveValue('75');
    fill('Peso (kg)', '75.4');
    press('Guardar cambios');

    expect(await screen.findByText('Peso corregido')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/weights/2026-09-21')).toEqual([{ weight_kg: 75.4 }]);
  });

  it('saves nothing when the weight is the same', async () => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    await openWeight(/Ayer/);

    press('Guardar cambios');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // A second change, so there is something to wait for.
    await openWeight(/Ayer/);
    fill('Peso (kg)', '74.6');
    press('Guardar cambios');
    await screen.findByText('Peso corregido');
    expect(sentBodies(fetchMock, 'PUT', '/weights/2026-09-23')).toEqual([{ weight_kg: 74.6 }]);
  });

  it.each([
    ['', 'Este campo es obligatorio.'],
    ['setenta', 'Escribe solo números.'],
    ['24.9', 'Debe estar entre 25 y 350 kg.'],
    ['75.123', 'Usa como máximo 2 decimales.'],
  ])('explains what is wrong with "%s"', async (typed, message) => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    const sheet = await openTodaySheet();
    const field = sheet.getByLabelText('Peso (kg)');

    fill('Peso (kg)', typed);
    press('Registrar peso');

    expect(field).toHaveAccessibleDescription(new RegExp(message.replaceAll('.', '\\.')));
    expect(field).toBeInvalid();
    expect(field).toHaveFocus();
    expect(sentBodies(fetchMock, 'PUT', `/weights/${TODAY}`)).toEqual([]);
    fill('Peso (kg)', '75');
    expect(field).toBeValid();
  });

  it('offers another try when it was not saved', async () => {
    const { down } = openProgress({ weights: WEEK_OF_WEIGHTS });
    await openTodaySheet();
    down.add('/weights');
    fill('Peso (kg)', '74.8');
    press('Registrar peso');

    expect(await screen.findByText(`No se guardó tu peso. ${SERVER_ERROR}`)).toBeInTheDocument();
    down.clear();
    press('Reintentar');

    expect(await screen.findByText('Peso registrado')).toBeInTheDocument();
    expect(await screen.findByText('Último peso: 74.8 kg, hoy.')).toBeInTheDocument();
  });

  it('says how it went even after leaving the screen', async () => {
    let finish = () => {};
    const pause = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const { router } = openProgress({ weights: WEEK_OF_WEIGHTS }, (_, { method }) =>
      method === 'PUT'
        ? pause.then(() => jsonResponse({ date: TODAY, weight_kg: 74.8, new_target_kcal: 3270 }))
        : undefined,
    );
    await openTodaySheet();
    fill('Peso (kg)', '74.8');
    press('Registrar peso');
    expect(await screen.findByRole('button', { name: 'Guardando…' })).toBeEnabled();

    await router.navigate('/perfil');
    await findTitle('Perfil');
    finish();

    expect(
      await screen.findByText('Peso registrado. Tu meta ahora es 3,270 kcal.'),
    ).toBeInTheDocument();
  });
});

describe('deleting a weight', () => {
  it('deletes it, can undo it and leaves the focus in the section', async () => {
    const { fetchMock } = openProgress({ weights: WEEK_OF_WEIGHTS });
    await openWeight(/Ayer/);
    press('Eliminar peso');

    expect(screen.getByRole('heading', { name: 'Tu peso' })).toHaveFocus();
    expect(await screen.findByText('Peso eliminado')).toBeInTheDocument();
    expect(await screen.findByText(/^Último peso: 75 kg, el lunes 21/)).toBeInTheDocument();

    press('Deshacer');

    expect(await screen.findByText('Peso restaurado')).toBeInTheDocument();
    expect(sentBodies(fetchMock, 'PUT', '/weights/2026-09-23')).toEqual([{ weight_kg: 74.5 }]);
    expect(await screen.findByText('Último peso: 74.5 kg, ayer.')).toBeInTheDocument();
  });

  it('explains that the only weight stays', async () => {
    openProgress({ weights: { [TODAY]: 75 } });
    await openWeight(/Hoy/);
    press('Eliminar peso');

    expect(await screen.findByText(/Es tu único peso registrado/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument();
    expect(await findSection('Últimos pesos')).toHaveTextContent('75 kg');
  });
});

const THREE_DAYS = {
  '2026-09-20': { kcal: 3100, protein_g: 140 },
  '2026-09-22': { kcal: 2000, protein_g: 90.25 },
  [TODAY]: { kcal: 1316, protein_g: 59.1 },
};
const SUMMARY = {
  logged_days: 2,
  averages: { kcal: 2550, protein_g: 115.13, carbs_g: 0, fat_g: 0, fiber_g: 0, alcohol_g: 0 },
  kcal_on_target: { days: 1, pct: 50 },
  protein_on_target: { days: 1, pct: 50 },
};

describe('the intake', () => {
  it('shows the averages and how many days were on target', async () => {
    openProgress({ intake: THREE_DAYS, summary: SUMMARY });

    const section = within(await findSection('Tu consumo'));
    expect(
      await section.findByText('Promedio de 2 días con registros en los 7 anteriores a hoy.'),
    ).toBeInTheDocument();
    expect(
      section
        .getAllByRole('listitem')
        .slice(0, 4)
        .map((row) => row.textContent),
    ).toEqual([
      'Kcal al día2,550 kcal',
      'Proteína al día115.1 g',
      'Cerca de tu meta de kcal1 de 2 días',
      'Con tu meta de proteína1 de 2 días',
    ]);
  });

  it('shows each day against its target, also in a table', async () => {
    openProgress({ intake: THREE_DAYS, summary: SUMMARY });

    const kcal = await findSection('Kcal por día');
    expect(kcal).toHaveTextContent('Meta (hoy 3,280 kcal)');
    expect(tableRows('Kcal por día')).toEqual([
      'Hoy | 1,316 kcal | 3,280 kcal',
      '23 set | Sin registros | 3,280 kcal',
      '22 set | 2,000 kcal | 3,280 kcal',
      '21 set | Sin registros | 3,280 kcal',
      '20 set | 3,100 kcal | 3,280 kcal',
      '19 set | Sin registros | 3,280 kcal',
      '18 set | Sin registros | 3,280 kcal',
      '17 set | Sin registros | 3,280 kcal',
    ]);
    expect(tableRows('Proteína por día')[2]).toBe('22 set | 90.3 g | 135 g');
    await waitFor(() => expect(kcal.querySelectorAll('.recharts-rectangle')).toHaveLength(3));
    expect(
      [...kcal.querySelectorAll('.recharts-xAxis-tick-labels text')].map(
        (tick) => tick.textContent,
      ),
    ).toEqual(['jue', 'vie', 'sáb', 'dom', 'lun', 'mar', 'mié', 'Hoy']);
  });

  it('leaves out the targets that do not exist yet', async () => {
    openProgress({ intake: THREE_DAYS }, (url) =>
      url.pathname === '/api/v1/stats/daily'
        ? jsonResponse([
            {
              date: TODAY,
              has_entries: true,
              targets: null,
              totals: { ...SUMMARY.averages, kcal: 500 },
              animal_g: 0,
              plant_g: 0,
            },
          ])
        : undefined,
    );

    const kcal = await findSection('Kcal por día');
    expect(within(kcal).queryByText(/^Meta \(/)).not.toBeInTheDocument();
    expect(tableRows('Kcal por día')).toEqual(['Hoy | 500 kcal | —']);
  });

  it('keeps the old period on screen while the new one loads', async () => {
    let finish = () => {};
    const pause = new Promise<void>((resolve) => {
      finish = resolve;
    });
    openProgress({ intake: THREE_DAYS, summary: SUMMARY }, (url) =>
      url.searchParams.get('days') === '30'
        ? pause.then(() =>
            jsonResponse({ ...SUMMARY, start_date: '', end_date: '', logged_days: 21 }),
          )
        : undefined,
    );
    const section = within(await findSection('Tu consumo'));
    await section.findByText(/^Promedio de 2 días/);

    fireEvent.click(section.getByRole('radio', { name: '30 días' }));
    await waitFor(() => expect(tableRows('Kcal por día')).toHaveLength(31));
    expect(section.getByText(/^Promedio de 2 días/).closest('[inert]')).not.toBeNull();
    finish();

    expect(
      await section.findByText('Promedio de 21 días con registros en los 30 anteriores a hoy.'),
    ).toBeInTheDocument();
    expect(section.getByText(/^Promedio de 21 días/).closest('[inert]')).toBeNull();
  });

  it('invites to log when there is nothing yet', async () => {
    openProgress();

    const section = within(await findSection('Tu consumo'));
    expect(await section.findByText(/^Aún no hay registros en estos 7 días/)).toBeInTheDocument();
    expect(section.getByRole('link', { name: 'Agregar un alimento' })).toHaveAttribute(
      'href',
      '/agregar',
    );
    expect(screen.queryByRole('region', { name: 'Kcal por día' })).not.toBeInTheDocument();
  });

  it('shows today on the first day, even without averages', async () => {
    openProgress({ intake: { [TODAY]: { kcal: 500, protein_g: 20 } } });

    expect(await screen.findByText(/^Mañana verás aquí tu primer promedio/)).toBeInTheDocument();
    expect(await findSection('Kcal por día')).toBeInTheDocument();
  });
});

describe('when the API fails', () => {
  it('lets each section fail and recover on its own', async () => {
    const { handler } = createProgressApi({ weights: WEEK_OF_WEIGHTS, intake: THREE_DAYS });
    let isDown = true;
    mockFetch((url, request) =>
      isDown && url.pathname.startsWith('/api/v1/stats')
        ? errorResponse(500, 'internal_error', SERVER_ERROR)
        : handler(url, request),
    );
    renderApp('/progreso');

    const section = within(await findSection('Tu consumo'));
    expect(await section.findByText(SERVER_ERROR)).toBeInTheDocument();
    expect(await screen.findByText('Último peso: 74.5 kg, ayer.')).toBeInTheDocument();
    isDown = false;
    fireEvent.click(section.getByRole('button', { name: /intentar/i }));

    expect(await findSection('Kcal por día')).toBeInTheDocument();
    expect(section.queryByText(SERVER_ERROR)).not.toBeInTheDocument();
  });

  it('says so when the weights do not arrive', async () => {
    const { handler } = createProgressApi({ intake: THREE_DAYS });
    mockFetch((url, request) =>
      url.pathname === '/api/v1/weights'
        ? errorResponse(500, 'internal_error', SERVER_ERROR)
        : handler(url, request),
    );
    renderApp('/progreso');

    const section = within(await findSection('Tu peso'));
    expect(await section.findByText(SERVER_ERROR)).toBeInTheDocument();
    expect(section.queryByRole('button', { name: /peso de hoy/ })).not.toBeInTheDocument();
    expect(await findSection('Kcal por día')).toBeInTheDocument();
  });
});
