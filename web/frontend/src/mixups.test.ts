import { describe, expect, it } from "vitest";

import {
  barWidth,
  describeMixup,
  describeTimes,
  describeTopMixup,
  formatRate,
} from "./mixups";
import { makeMixups } from "./test/helpers";

const PAIRS = makeMixups().pairs;

describe("describeTimes", () => {
  it("uses the singular for one time only", () => {
    expect(describeTimes(1)).toBe("1 time");
    expect(describeTimes(4)).toBe("4 times");
  });
});

describe("formatRate", () => {
  it("rounds to whole percent", () => {
    expect(formatRate(20)).toBe("20%");
    expect(formatRate(66.7)).toBe("67%");
    expect(formatRate(33.3)).toBe("33%");
  });

  it("shows very small rates as less than 1%", () => {
    expect(formatRate(0.4)).toBe("<1%");
  });
});

describe("describeMixup", () => {
  it("names the correct and the chosen article", () => {
    expect(describeMixup(PAIRS[0])).toBe(
      "Words that are die, answered as der: 4 times, 20%",
    );
  });
});

describe("barWidth", () => {
  it("gives the highest rate the full width", () => {
    expect(barWidth(PAIRS[0], PAIRS)).toBe(100);
  });

  it("scales the other bars to it", () => {
    expect(barWidth(PAIRS[1], PAIRS)).toBe(50);
  });

  it("never makes a bar invisible", () => {
    const pairs = [
      { ...PAIRS[0], rate: 50 },
      { ...PAIRS[1], rate: 0.5 },
    ];

    expect(barWidth(pairs[1], pairs)).toBe(4);
  });

  it("is empty when every rate is zero", () => {
    expect(barWidth({ ...PAIRS[0], rate: 0 }, [{ ...PAIRS[0], rate: 0 }])).toBe(0);
  });
});

describe("describeTopMixup", () => {
  it("describes the first mix-up", () => {
    expect(describeTopMixup(makeMixups())).toBe("You most often pick der for die words.");
  });

  it("is null without mix-ups", () => {
    expect(describeTopMixup(makeMixups({ total_wrong: 0, pairs: [] }))).toBeNull();
  });
});