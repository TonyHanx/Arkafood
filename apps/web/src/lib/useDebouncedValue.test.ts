import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useDebouncedValue } from './useDebouncedValue';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDebouncedValue', () => {
  it('keeps the last value only after it stops changing', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 250), {
      initialProps: { value: 'l' },
    });

    rerender({ value: 'lo' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender({ value: 'lomo' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current).toBe('l');

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe('lomo');
  });
});
