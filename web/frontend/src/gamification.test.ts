import { describe, expect, it } from "vitest";

import {
  achievementPercent,
  collectAchievements,
  describeAchievementProgress,
  describeAward,
  filterAchievements,
  formatPoints,
  formatUnlockDate,
  groupAchievements,
  levelPercent,
  sumParts,
  sumPoints,
  tierLabel,
} from "./gamification";
import {
  makeAchievement,
  makeAchievements,
  makeAward,
  makeGamification,
} from "./test/helpers";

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

describe("tierLabel", () => {
  it("writes the tier out", () => {
    expect(tierLabel("bronze")).toBe("Bronze");
    expect(tierLabel("silver")).toBe("Silver");
    expect(tierLabel("gold")).toBe("Gold");
  });

  it("is empty for an achievement without tiers", () => {
    expect(tierLabel(null)).toBe("");
  });
});

describe("filterAchievements", () => {
  const { achievements } = makeAchievements();

  it("keeps everything for all", () => {
    expect(filterAchievements(achievements, "all")).toHaveLength(4);
  });

  it("keeps the unlocked or the locked ones", () => {
    expect(filterAchievements(achievements, "unlocked").map((a) => a.id)).toEqual(["first_answer"]);
    expect(filterAchievements(achievements, "locked")).toHaveLength(3);
  });
});

describe("groupAchievements", () => {
  it("groups in the order of the groups", () => {
    const { groups, achievements } = makeAchievements();

    const grouped = groupAchievements(groups, achievements);

    expect(grouped.map((entry) => entry.group.id)).toEqual(["answers", "accuracy"]);
    expect(grouped[0].achievements.map((a) => a.id)).toEqual([
      "first_answer",
      "answers_100",
      "answers_500",
    ]);
  });

  it("leaves out groups without achievements", () => {
    const { groups, achievements } = makeAchievements();

    const grouped = groupAchievements(groups, achievements.slice(0, 1));

    expect(grouped.map((entry) => entry.group.id)).toEqual(["answers"]);
  });
});

describe("achievementPercent", () => {
  it("is how far the achievement is", () => {
    expect(achievementPercent(makeAchievement({ value: 25, target: 100 }))).toBe(25);
  });

  it("is full when unlocked", () => {
    expect(achievementPercent(makeAchievement({ unlocked: true, value: 0 }))).toBe(100);
  });

  it("stays between 0 and 100 and copes with a target of 0", () => {
    expect(achievementPercent(makeAchievement({ value: 500, target: 100 }))).toBe(100);
    expect(achievementPercent(makeAchievement({ value: -3, target: 100 }))).toBe(0);
    expect(achievementPercent(makeAchievement({ value: 3, target: 0 }))).toBe(0);
  });
});

describe("describeAchievementProgress", () => {
  it("writes the value and the target", () => {
    expect(describeAchievementProgress(makeAchievement({ value: 37, target: 100 }))).toBe(
      "37 of 100",
    );
    expect(describeAchievementProgress(makeAchievement({ value: 1200, target: 2000 }))).toBe(
      "1,200 of 2,000",
    );
  });

  it("keeps the unit and one decimal for fractions", () => {
    const achievement = makeAchievement({ unit: "%", value: 87.5, target: 90 });

    expect(describeAchievementProgress(achievement)).toBe("87.5% of 90%");
  });
});

describe("formatUnlockDate", () => {
  it("shows the day, month and year", () => {
    expect(formatUnlockDate("2026-12-10T12:00:00Z", "UTC")).toBe("10 Dec 2026");
  });

  it("returns text that is not a time unchanged", () => {
    expect(formatUnlockDate("soon")).toBe("soon");
  });
});

describe("collectAchievements", () => {
  const first = makeAchievement({ id: "first_answer", name: "First steps" });
  const second = makeAchievement({ id: "answers_100", name: "Warm-up" });

  it("collects the achievements of all awards, each one once", () => {
    const awards = [
      makeAward({ achievements: [first] }),
      makeAward({ achievements: [] }),
      makeAward({ achievements: [first, second] }),
    ];

    expect(collectAchievements(awards).map((a) => a.id)).toEqual(["first_answer", "answers_100"]);
  });

  it("is empty for no awards", () => {
    expect(collectAchievements([])).toEqual([]);
  });
});