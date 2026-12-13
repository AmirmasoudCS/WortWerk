import { describe, expect, it } from "vitest";

import {
  describeAward,
  formatPoints,
  levelPercent,
  sumParts,
  sumPoints,
} from "./gamification";
import { makeAward, makeGamification } from "./test/helpers";

describe("formatPoints", () => {
  it("adds thousands separators", () => {
    expect(formatPoints(0)).toBe("0");
    expect(formatPoints(999)).toBe("999");
    expect(formatPoints(1240)).toBe("1,240");
    expect(formatPoints(1234567)).toBe("1,234,567");
  });
});

describe("describeAward", () => {
  it("names what the points are for", () => {
    expect(describeAward(makeAward({ parts: { first_answers: 10 } }))).toBe("First answer");
  });

  it("joins several parts in a fixed order", () => {
    const award = makeAward({ parts: { mastery: 25, reviews: 6 } });

    expect(describeAward(award)).toBe("Review · Mastered!");
  });

  it("is empty without points", () => {
    expect(describeAward(makeAward({ parts: {} }))).toBe("");
    expect(describeAward(makeAward({ parts: { reviews: 0 } }))).toBe("");
  });
});

describe("levelPercent", () => {
  it("is how far the user is between two levels", () => {
    const summary = makeGamification({
      level_start: 100,
      next_level_at: 300,
      points_into_level: 50,
    });

    expect(levelPercent(summary)).toBe(25);
  });

  it("is zero at the start of a level", () => {
    expect(levelPercent(makeGamification({ points_into_level: 0 }))).toBe(0);
  });

  it("stays between 0 and 100", () => {
    expect(levelPercent(makeGamification({ points_into_level: 5000 }))).toBe(100);
    expect(levelPercent(makeGamification({ points_into_level: -5 }))).toBe(0);
  });

  it("copes with a level of no size", () => {
    expect(levelPercent(makeGamification({ level_start: 100, next_level_at: 100 }))).toBe(0);
  });
});

describe("sumParts and sumPoints", () => {
  const awards = [
    makeAward({ points_earned: 10, parts: { first_answers: 10 } }),
    makeAward({ points_earned: 31, parts: { reviews: 6, mastery: 25 } }),
    makeAward({ points_earned: 3, parts: { first_answers: 3 } }),
    makeAward({ points_earned: 0, parts: {} }),
  ];

  it("adds the parts source by source", () => {
    expect(sumParts(awards)).toEqual({ first_answers: 13, reviews: 6, mastery: 25 });
  });

  it("adds all the points", () => {
    expect(sumPoints(awards)).toBe(44);
  });

  it("is empty for no awards", () => {
    expect(sumParts([])).toEqual({});
    expect(sumPoints([])).toBe(0);
  });
});