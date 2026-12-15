import { vi } from 'vitest';

import { todayInLima } from '../lib/dates';
import { createAccountApi, MEMBER } from './fakeAccountApi';
import { createDiaryApi } from './fakeDiaryApi';
import { respondLikeFoodsApi } from './fakeFoodsApi';
import { createProgressApi } from './fakeProgressApi';

export type FakeRequest = { method: string; body: unknown };

/** Answers one request, or returns undefined to leave it to the next handler. */
export type FetchHandler = (
  url: URL,
  request: FakeRequest,
) => Response | undefined | Promise<Response | undefined>;

/**
 * Replaces the global fetch; the returned mock records every request. What `handler` does
 * not answer goes to the fake API, with a signed-in user who finished the onboarding and has
 * an empty diary and no weights.
 */
export function mockFetch(handler: FetchHandler = () => undefined) {
  const handlers: FetchHandler[] = [
    handler,
    createAccountApi(MEMBER),
    createDiaryApi(todayInLima()),
    createProgressApi().handler,
    respondLikeFoodsApi,
  ];
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const request = { method: init.method ?? 'GET', body: parseBody(init.body) };
    for (const respond of handlers) {
      const response = await respond(url, request);
      if (response) {
        return response;
      }
    }
    throw new Error(`Unexpected request: ${request.method} ${input}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

type FetchMock = ReturnType<typeof mockFetch>;

function parseBody(body: RequestInit['body']): unknown {
  return typeof body === 'string' ? JSON.parse(body) : undefined;
}

/** Bodies sent to one endpoint, in order. */
export function sentBodies(fetchMock: FetchMock, method: string, path: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([input, init]) => input === `/api/v1${path}` && init?.method === method)
    .map(([, init]) => parseBody(init?.body));
}

export function searchRequests(fetchMock: FetchMock): URLSearchParams[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(input, 'http://localhost'))
    .filter((url) => url.pathname === '/api/v1/foods')
    .map((url) => url.searchParams);
}
