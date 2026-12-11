import { describe, expect, it } from "vitest";

import { makeRule } from "./test/helpers";
import {
  filterRules,
  groupByStrength,
  sortRuleWords,
  summarizeRule,
} from "./rules";

const RULES = [
  makeRule({ title: "-heit", article: "die", strength: "always" }),
  makeRule({ title: "-chen", article: "das", strength: "always" }),
  makeRule({ title: "-ung", article: "die", strength: "nearly always" }),
  makeRule({ title: "-or", article: "der", strength: "mostly" }),
];

describe("filterRules", () => {
  it("keeps every rule for all articles", () => {
    expect(filterRules(RULES, "all")).toEqual(RULES);
  });

  it("keeps only the rules of one article", () => {
    expect(filterRules(RULES, "die").map((rule) => rule.title)).toEqual(["-heit", "-ung"]);
    expect(filterRules(RULES, "der").map((rule) => rule.title)).toEqual(["-or"]);
  });
});

describe("groupByStrength", () => {
  it("groups the rules, strongest first", () => {
    const groups = groupByStrength(RULES);

    expect(groups.map((group) => group.strength)).toEqual([
      "always",
      "nearly always",
      "mostly",
    ]);
    expect(groups[0].rules.map((rule) => rule.title)).toEqual(["-heit", "-chen"]);
  });

  it("leaves out groups without rules", () => {
    const groups = groupByStrength([RULES[3]]);

    expect(groups.map((group) => group.strength)).toEqual(["mostly"]);
  });

  it("returns nothing for no rules", () => {
    expect(groupByStrength([])).toEqual([]);
  });
});

describe("sortRuleWords", () => {
  it("sorts the words alphabetically without changing the original", () => {
    const words = [
      { german: "Zeitung", article: "die" as const },
      { german: "Änderung", article: "die" as const },
      { german: "Bildung", article: "die" as const },
    ];

    expect(sortRuleWords(words).map((word) => word.german)).toEqual([
      "Änderung",
      "Bildung",
      "Zeitung",
    ]);
    expect(words[0].german).toBe("Zeitung");
  });
});

describe("summarizeRule", () => {
  it("says when there are no words yet", () => {
    expect(summarizeRule(makeRule())).toBe(
      "No words with this rule in your vocabulary yet.",
    );
  });

  it("counts the words that follow the rule", () => {
    const one = makeRule({ follows: [{ german: "Freiheit", article: "die" }] });
    const two = makeRule({
      follows: [
        { german: "Freiheit", article: "die" },
        { german: "Gesundheit", article: "die" },
      ],
    });

    expect(summarizeRule(one)).toBe("1 word follows it");
    expect(summarizeRule(two)).toBe("2 words follow it");
  });

  it("adds the exceptions", () => {
    const rule = makeRule({
      follows: [{ german: "Zeitung", article: "die" }],
      exceptions: [
        { german: "Sprung", article: "der" },
        { german: "Hering", article: "der" },
      ],
    });

    expect(summarizeRule(rule)).toBe("1 word follows it · 2 exceptions");
    expect(
      summarizeRule(makeRule({ exceptions: [{ german: "Sprung", article: "der" }] })),
    ).toBe("0 words follow it · 1 exception");
  });
});