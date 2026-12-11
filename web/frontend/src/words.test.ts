import { describe, expect, it } from "vitest";

import { makeWord } from "./test/helpers";
import {
  NO_FILTERS,
  compareGerman,
  countByStatus,
  describeWord,
  filterWords,
  formatDue,
  matchesSearch,
  sortWords,
} from "./words";

const WORDS = [
  makeWord({ word_id: 1, german: "Hund", article: "der", level: "A1", status: "mastered" }),
  makeWord({ word_id: 2, german: "Mädchen", article: "das", level: "A1", status: "learning" }),
  makeWord({ word_id: 3, german: "Freiheit", article: "die", level: "B1", status: "weak" }),
  makeWord({ word_id: 4, german: "Straße", article: "die", level: "A2", status: "new" }),
];

describe("matchesSearch", () => {
  it("matches everything for an empty search", () => {
    expect(matchesSearch("Hund", "")).toBe(true);
    expect(matchesSearch("Hund", "   ")).toBe(true);
  });

  it("finds part of a word and ignores case", () => {
    expect(matchesSearch("Freiheit", "heit")).toBe(true);
    expect(matchesSearch("Freiheit", "FREI")).toBe(true);
    expect(matchesSearch("Freiheit", "hund")).toBe(false);
  });

  it("ignores spaces around the search", () => {
    expect(matchesSearch("Hund", "  hund ")).toBe(true);
  });

  it("finds umlauts with or without the dots", () => {
    expect(matchesSearch("Mädchen", "mädchen")).toBe(true);
    expect(matchesSearch("Mädchen", "madchen")).toBe(true);
    expect(matchesSearch("Mädchen", "maedchen")).toBe(true);
    expect(matchesSearch("Übung", "uebung")).toBe(true);
    expect(matchesSearch("Übung", "ubung")).toBe(true);
  });

  it("finds ß as ss and the other way round", () => {
    expect(matchesSearch("Straße", "strasse")).toBe(true);
    expect(matchesSearch("Straße", "straße")).toBe(true);
    expect(matchesSearch("Strasse", "straße")).toBe(true);
  });

  it("does not match unrelated words", () => {
    expect(matchesSearch("Mädchen", "maus")).toBe(false);
  });
});

describe("filterWords", () => {
  it("returns every word without filters", () => {
    expect(filterWords(WORDS, NO_FILTERS)).toHaveLength(4);
  });

  it("filters by search text", () => {
    expect(filterWords(WORDS, { ...NO_FILTERS, query: "maed" })).toEqual([WORDS[1]]);
  });

  it("filters by status", () => {
    expect(filterWords(WORDS, { ...NO_FILTERS, status: "weak" })).toEqual([WORDS[2]]);
  });

  it("filters by article", () => {
    expect(filterWords(WORDS, { ...NO_FILTERS, article: "die" })).toEqual([
      WORDS[2],
      WORDS[3],
    ]);
  });

  it("filters by level", () => {
    expect(filterWords(WORDS, { ...NO_FILTERS, level: "A1" })).toEqual([
      WORDS[0],
      WORDS[1],
    ]);
  });

  it("combines all filters", () => {
    const filters = { query: "s", status: "new" as const, article: "die" as const, level: "A2" };

    expect(filterWords(WORDS, filters)).toEqual([WORDS[3]]);
    expect(filterWords(WORDS, { ...filters, level: "B1" })).toEqual([]);
  });
});

describe("countByStatus", () => {
  it("counts the words of each status", () => {
    expect(countByStatus(WORDS)).toEqual({
      new: 1,
      learning: 1,
      weak: 1,
      mastered: 1,
    });
  });

  it("counts zero for an empty list", () => {
    expect(countByStatus([])).toEqual({ new: 0, learning: 0, weak: 0, mastered: 0 });
  });
});

describe("sortWords", () => {
  it("sorts alphabetically with umlauts next to their letter", () => {
    const sorted = sortWords([
      makeWord({ word_id: 1, german: "Zug" }),
      makeWord({ word_id: 2, german: "Äpfel" }),
      makeWord({ word_id: 3, german: "Baum" }),
      makeWord({ word_id: 4, german: "Auto" }),
    ]);

    expect(sorted.map((word) => word.german)).toEqual(["Äpfel", "Auto", "Baum", "Zug"]);
  });

  it("does not change the original list", () => {
    const original = [
      makeWord({ word_id: 1, german: "Zug" }),
      makeWord({ word_id: 2, german: "Auto" }),
    ];

    sortWords(original);

    expect(original[0].german).toBe("Zug");
  });
});

describe("compareGerman", () => {
  it("puts umlauts next to their letter", () => {
    expect(compareGerman("Äpfel", "Auto")).toBeLessThan(0);
    expect(compareGerman("Zug", "Äpfel")).toBeGreaterThan(0);
    expect(compareGerman("Hund", "Hund")).toBe(0);
  });
});

describe("formatDue", () => {
  it("describes how soon a word is due", () => {
    expect(formatDue(0)).toBe("due now");
    expect(formatDue(1)).toBe("due tomorrow");
    expect(formatDue(7)).toBe("due in 7 days");
  });
});

describe("describeWord", () => {
  it("says a new word was not practised yet", () => {
    expect(describeWord(makeWord({ level: "A1" }))).toBe("A1 · not practised yet");
  });

  it("shows the result and when the word is due", () => {
    const word = makeWord({
      level: "B1",
      status: "weak",
      attempts: 4,
      correct: 1,
      due_in_days: 0,
    });

    expect(describeWord(word)).toBe("B1 · 1/4 correct · due now");
  });

  it("leaves out a missing level", () => {
    const word = makeWord({
      level: null,
      status: "learning",
      attempts: 2,
      correct: 2,
      due_in_days: 3,
    });

    expect(describeWord(word)).toBe("2/2 correct · due in 3 days");
  });
});