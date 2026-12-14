import { onlineManager } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { ApiError } from './api';
import { createQueryClient } from './queryClient';

function retryPolicy() {
  const retry = createQueryClient().getDefaultOptions().queries?.retry;
  if (typeof retry !== 'function') {
    throw new Error('Expected a retry function');
  }
  return retry;
}

describe('createQueryClient', () => {
  it('never retries client errors such as a missing food', () => {
    expect(retryPolicy()(0, new ApiError(404, 'not_found', 'No encontramos ese alimento.'))).toBe(
      false,
    );
  });

  it('retries connection and server errors twice', () => {
    const networkError = new ApiError(0, 'network_error', 'Sin conexión');
    const serverError = new ApiError(500, 'internal_error', 'Error');

    expect(retryPolicy()(0, networkError)).toBe(true);
    expect(retryPolicy()(1, serverError)).toBe(true);
    expect(retryPolicy()(2, serverError)).toBe(false);
  });

  it('fails at once without connection, instead of waiting in silence', async () => {
    const queryClient = createQueryClient();
    const request = () => Promise.reject(new ApiError(0, 'network_error', 'Sin conexión'));
    onlineManager.setOnline(false);

    try {
      await expect(
        queryClient.fetchQuery({ queryKey: ['day'], queryFn: request, retry: false }),
      ).rejects.toThrow('Sin conexión');
      await expect(
        queryClient.getMutationCache().build(queryClient, { mutationFn: request }).execute({}),
      ).rejects.toThrow('Sin conexión');
    } finally {
      onlineManager.setOnline(true);
    }
  });
});
