import { describe, expect, it } from "vitest";

import { formatClock, formatSeconds, formatStability } from "./format";

describe("formatSeconds", () => {
  it("shows a dash when there is no time", () => {
    expect(formatSeconds(null)).toBe("–");
    expect(formatSeconds(undefined)).toBe("–");
  });

  it("converts milliseconds to seconds with one decimal", () => {
    expect(formatSeconds(0)).toBe("0.0 s");
    expect(formatSeconds(2400)).toBe("2.4 s");
    expect(formatSeconds(12500)).toBe("12.5 s");
  });

  it("rounds to the nearest tenth", () => {
    expect(formatSeconds(999)).toBe("1.0 s");
    expect(formatSeconds(2349)).toBe("2.3 s");
  });
});

describe("formatClock", () => {
  it("starts at 0:00", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(999)).toBe("0:00");
  });

  it("pads the seconds", () => {
    expect(formatClock(1000)).toBe("0:01");
    expect(formatClock(65000)).toBe("1:05");
  });

  it("keeps counting minutes past ten and past an hour", () => {
    expect(formatClock(600000)).toBe("10:00");
    expect(formatClock(3725000)).toBe("62:05");
  });
});

describe("formatStability", () => {
  it("describes short and long memories", () => {
    expect(formatStability(0.3)).toBe("under 1 day");
    expect(formatStability(1)).toBe("1 day");
    expect(formatStability(12.34)).toBe("12.3 days");
  });
});