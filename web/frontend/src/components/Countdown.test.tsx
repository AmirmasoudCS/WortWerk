import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Countdown from "./Countdown";

describe("Countdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("updates by minute, then by second", () => {
    const onEnd = vi.fn();
    render(<Countdown seconds={125} onEnd={onEnd} />);
    expect(screen.getByText("2m left")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(6_000));
    expect(screen.getByText("1m left")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(61_000));
    expect(screen.getByText("58s left")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(60_000));
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("shows days and hours", () => {
    render(<Countdown seconds={90_000} onEnd={vi.fn()} />);

    expect(screen.getByText("1d 1h 0m left")).toBeInTheDocument();
  });
});