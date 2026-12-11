import { describe, expect, it } from "vitest";

import { describeWords, forecastBars, sumNextDays } from "./forecast";
import { makeForecast } from "./test/helpers";

describe("describeWords", () => {
  it("uses the singular for one word only", () => {
    expect(describeWords(0)).toBe("0 words");
    expect(describeWords(1)).toBe("1 word");
    expect(describeWords(12)).toBe("12 words");
  });
});

describe("forecastBars", () => {
  it("starts with the words due now, then one bar for each day", () => {
    const bars = forecastBars(
      makeForecast({ due_now: 3, days: [2, 1, 0, 4, 0, 0, 1] }),
    );

    expect(bars.map((bar) => bar.label)).toEqual([
      "Now",
      "1d",
      "2d",
      "3d",
      "4d",
      "5d",
      "6d",
      "7d",
    ]);
    expect(bars.map((bar) => bar.count)).toEqual([3, 2, 1, 0, 4, 0, 0, 1]);
  });

  it("describes the bars for screen readers", () => {
    const bars = forecastBars(makeForecast());

    expect(bars[0].description).toBe("Now");
    expect(bars[1].description).toBe("In 1 day");
    expect(bars[2].description).toBe("In 2 days");
  });

  it("follows the number of days it was given", () => {
    expect(forecastBars(makeForecast({ days: [1, 2] }))).toHaveLength(3);
  });
});

describe("sumNextDays", () => {
  it("adds up the days without the words due now", () => {
    expect(sumNextDays(makeForecast({ due_now: 9, days: [2, 1, 0, 4, 0, 0, 1] }))).toBe(8);
  });

  it("is zero when nothing is coming up", () => {
    expect(sumNextDays(makeForecast({ days: [0, 0, 0, 0, 0, 0, 0] }))).toBe(0);
  });
});