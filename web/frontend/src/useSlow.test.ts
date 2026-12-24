import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSlow } from "./useSlow";

describe("useSlow", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("turns true after the delay while loading", () => {
    const { result } = renderHook(() => useSlow(true, 4000));

    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(4001));

    expect(result.current).toBe(true);
  });

  it("stays false when loading ends in time", () => {
    const { result, rerender } = renderHook(({ loading }) => useSlow(loading, 4000), {
      initialProps: { loading: true },
    });

    act(() => vi.advanceTimersByTime(2000));
    rerender({ loading: false });
    act(() => vi.advanceTimersByTime(5000));

    expect(result.current).toBe(false);
  });
});