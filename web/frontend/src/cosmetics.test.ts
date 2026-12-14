import { describe, expect, it } from "vitest";

import {
  BANNER_STYLES,
  bannerStyle,
  collectCosmetics,
  countUnlocked,
  describeNewCosmetic,
  itemsOfType,
} from "./cosmetics";
import { makeAward, makeCosmetic, makeCosmetics } from "./test/helpers";

describe("bannerStyle", () => {
  it("has colours for every banner the server offers", () => {
    for (const id of ["dawn", "meadow", "ocean", "sunset", "aurora", "midnight"]) {
      expect(BANNER_STYLES[id]).toContain("from-");
      expect(BANNER_STYLES[id]).toContain("dark:from-");
    }
  });

  it("gives an unknown banner the colours of the free one", () => {
    expect(bannerStyle("nope")).toBe(BANNER_STYLES.dawn);
    expect(bannerStyle("ocean")).toBe(BANNER_STYLES.ocean);
  });

  it("never uses the colours of the articles", () => {
    for (const style of Object.values(BANNER_STYLES)) {
      expect(style).not.toMatch(/\b(?:from|via|to)-(?:der|die|das)\b/);
    }
  });
});

describe("itemsOfType and countUnlocked", () => {
  const { items } = makeCosmetics();

  it("keeps the items of one kind", () => {
    expect(itemsOfType(items, "title").map((item) => item.id)).toEqual([
      "neuling",
      "lehrling",
      "wortsammler",
    ]);
    expect(itemsOfType(items, "banner")).toHaveLength(2);
  });

  it("counts the unlocked ones", () => {
    expect(countUnlocked(itemsOfType(items, "title"))).toBe(2);
    expect(countUnlocked([])).toBe(0);
  });
});

describe("describeNewCosmetic", () => {
  it("names the kind and the cosmetic", () => {
    expect(describeNewCosmetic(makeCosmetic())).toBe("New title unlocked: Wortsammler");
    expect(describeNewCosmetic(makeCosmetic({ type: "emblem", name: "Feather" }))).toBe(
      "New emblem unlocked: Feather",
    );
    expect(describeNewCosmetic(makeCosmetic({ type: "accent", name: "Indigo" }))).toBe(
      "New colour unlocked: Indigo",
    );
  });
});

describe("collectCosmetics", () => {
  const title = makeCosmetic();
  const emblem = makeCosmetic({ id: "emblem_feather", type: "emblem", name: "Feather" });

  it("collects the new things of all awards, each one once", () => {
    const awards = [
      makeAward({ cosmetics: [title] }),
      makeAward({ cosmetics: [] }),
      makeAward({ cosmetics: [title, emblem] }),
    ];

    expect(collectCosmetics(awards).map((item) => item.id)).toEqual([
      "wortsammler",
      "emblem_feather",
    ]);
  });

  it("is empty for no awards", () => {
    expect(collectCosmetics([])).toEqual([]);
  });
});