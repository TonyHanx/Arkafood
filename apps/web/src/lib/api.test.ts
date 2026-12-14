import { describe, expect, it, vi } from 'vitest';

import { mockFetch } from '../test/mockFetch';
import { errorResponse, jsonResponse } from '../test/responses';
import { ApiError, apiGet, apiSend, buildApiUrl } from './api';

describe('buildApiUrl', () => {
  it('adds the API prefix and skips empty params', () => {
    expect(
      buildApiUrl('/foods', {
        q: 'lomo',
        category: undefined,
        high_protein: true,
        offset: 0,
        x: '',
      }),
    ).toBe('/api/v1/foods?q=lomo&high_protein=true&offset=0');
    expect(buildApiUrl('/foods/categories')).toBe('/api/v1/foods/categories');
  });
});

describe('apiGet', () => {
  it('returns the JSON body', async () => {
    mockFetch(() => jsonResponse({ status: 'ok' }));

    await expect(apiGet('/health')).resolves.toEqual({ status: 'ok' });
  });

  it('turns the error envelope into an ApiError', async () => {
    mockFetch(() =>
      errorResponse(422, 'validation_error', 'Revisa los datos enviados.', {
        limit: 'Debe ser menor o igual que 50.',
      }),
    );

    const error = await apiGet('/foods').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: 'validation_error',
      message: 'Revisa los datos enviados.',
      details: { limit: 'Debe ser menor o igual que 50.' },
    });
  });

  it('uses a generic message when the error has no envelope', async () => {
    mockFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));

    await expect(apiGet('/foods')).rejects.toMatchObject({
      status: 502,
      code: 'http_error',
      message: 'Algo salió mal de nuestro lado. Vuelve a intentarlo en un momento.',
    });
  });

  it('explains a failed connection', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });

    await expect(apiGet('/foods')).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
      message: 'No pudimos conectar con el servidor. Revisa tu conexión y vuelve a intentarlo.',
    });
  });

  it('lets a cancelled request fail as an abort, not as a network error', async () => {
    const controller = new AbortController();
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(abort)),
    );
    controller.abort();

    await expect(apiGet('/foods', {}, controller.signal)).rejects.toBe(abort);
  });
});

describe('apiSend', () => {
  it('sends the body as JSON, with the cookie of the same origin', async () => {
    const fetchMock = mockFetch(() => jsonResponse({ saved: true }));

    await expect(apiSend('PUT', '/profile', { height_cm: 175 })).resolves.toEqual({ saved: true });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/v1/profile');
    expect(init).toMatchObject({
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{"height_cm":175}',
    });
  });

  it('accepts an answer without content', async () => {
    mockFetch(() => new Response(null, { status: 204 }));

    await expect(apiSend('POST', '/auth/logout')).resolves.toBeUndefined();
  });
});
