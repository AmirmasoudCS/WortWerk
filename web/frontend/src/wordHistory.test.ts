import { describe, expect, it } from "vitest";

import { makeWordHistory } from "./test/helpers";
import { describeHistoryLimit, formatDateTime } from "./wordHistory";

describe("formatDateTime", () => {
  it("shows the day and the time", () => {
    const text = formatDateTime("2026-12-10T12:05:00Z", "UTC");

    expect(text).toContain("10 Dec 2026");
    expect(text).toContain("12:05");
  });

  it("shows the time in the given time zone", () => {
    expect(formatDateTime("2026-12-10T23:30:00Z", "UTC")).toContain("10 Dec 2026");
    expect(formatDateTime("2026-12-10T23:30:00Z", "Pacific/Auckland")).toContain("11 Dec 2026");
  });

  it("uses 00:xx for the first hour of the day", () => {
    expect(formatDateTime("2026-12-10T00:05:00Z", "UTC")).toContain("00:05");
  });

  it("returns text that is not a time unchanged", () => {
    expect(formatDateTime("soon")).toBe("soon");
  });
});

describe("describeHistoryLimit", () => {
  it("is null when every answer is listed", () => {
    expect(describeHistoryLimit(makeWordHistory({ attempts: 3 }))).toBeNull();
  });

  it("says how many of the answers are listed", () => {
    const history = makeWordHistory({ attempts: 60 });

    expect(describeHistoryLimit(history)).toBe("Showing the latest 3 of 60 answers.");
  });
});