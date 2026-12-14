import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCountUp } from './useCountUp';

function preferReducedMotion(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches } as MediaQueryList);
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useCountUp', () => {
  it('counts to the new value and stops exactly there', () => {
    preferReducedMotion(false);
    const { result, rerender } = renderHook(({ value }) => useCountUp(value, value, 400), {
      initialProps: { value: 2000 },
    });
    expect(result.current).toBe(2000);

    rerender({ value: 1000 });
    wait(150);
    expect(result.current).toBeLessThan(2000);
    expect(result.current).toBeGreaterThan(1000);
    wait(400);
    expect(result.current).toBe(1000);
  });

  it('can start from another number', () => {
    preferReducedMotion(false);
    const { result } = renderHook(() => useCountUp(1000, 2000, 400));

    expect(result.current).toBe(2000);
    wait(500);
    expect(result.current).toBe(1000);
  });

  it('jumps to the end with reduced motion', () => {
    preferReducedMotion(true);
    const { result } = renderHook(() => useCountUp(1000, 2000, 400));

    wait(20);
    expect(result.current).toBe(1000);
  });
});
