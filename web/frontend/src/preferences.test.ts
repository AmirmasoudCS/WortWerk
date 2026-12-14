import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ACCENTS,
  UNLOCKABLE_ACCENTS,
  DEFAULT_PREFERENCES,
  applyPreferences,
  loadPreferences,
  savePreferences,
} from "./preferences";
import { setPrefersDark } from "./test/helpers";

const KEY = "wortwerk_preferences";

describe("loading and saving preferences", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("uses the defaults when nothing is saved", () => {
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(DEFAULT_PREFERENCES).toEqual({
      mode: "system",
      accent: "blue",
      vibrate: true,
    });
  });

  it("remembers saved preferences", () => {
    const saved = { mode: "dark", accent: "pink", vibrate: false } as const;

    savePreferences(saved);

    expect(loadPreferences()).toEqual(saved);
  });

  it("replaces unknown values one by one", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ mode: "neon", accent: "teal", vibrate: "yes" }),
    );

    expect(loadPreferences()).toEqual({
      mode: "system",
      accent: "teal",
      vibrate: true,
    });
  });

  it("falls back to the defaults for corrupted data", () => {
    localStorage.setItem(KEY, "oops");

    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it("does not crash when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it("has five more colours to unlock", () => {
    expect(UNLOCKABLE_ACCENTS.map((accent) => accent.id)).toEqual([
      "indigo",
      "sky",
      "fuchsia",
      "lime",
      "slate",
    ]);
  });

  it("does not repeat a free colour among the colours to unlock", () => {
    const free = ACCENTS.map((accent) => accent.id);

    for (const accent of UNLOCKABLE_ACCENTS) {
      expect(free).not.toContain(accent.id);
    }
  });

  it("remembers a colour that was unlocked", () => {
    localStorage.setItem(
      "wortwerk_preferences",
      JSON.stringify({ mode: "dark", accent: "indigo", vibrate: true }),
    );

    expect(loadPreferences().accent).toBe("indigo");
  });

  it("offers the accent colours the stylesheet defines", () => {
    expect(ACCENTS.map((accent) => accent.id)).toEqual([
      "blue",
      "purple",
      "pink",
      "yellow",
      "green",
      "orange",
      "teal",
    ]);
  });
});

describe("applying preferences", () => {
  const root = document.documentElement;
  let themeColor: HTMLMetaElement;

  beforeEach(() => {
    themeColor = document.createElement("meta");
    themeColor.setAttribute("name", "theme-color");
    themeColor.setAttribute("content", "#fafaf9");
    document.head.appendChild(themeColor);
  });

  afterEach(() => {
    themeColor.remove();
  });

  it("dark mode sets the dark class, accent and colour scheme", () => {
    applyPreferences({ mode: "dark", accent: "purple", vibrate: true });

    expect(root.classList.contains("dark")).toBe(true);
    expect(root.dataset.accent).toBe("purple");
    expect(root.style.colorScheme).toBe("dark");
    expect(themeColor.getAttribute("content")).toBe("#0c0a09");
  });

  it("light mode removes the dark class", () => {
    root.classList.add("dark");

    applyPreferences({ mode: "light", accent: "blue", vibrate: true });

    expect(root.classList.contains("dark")).toBe(false);
    expect(root.style.colorScheme).toBe("light");
    expect(themeColor.getAttribute("content")).toBe("#fafaf9");
  });

  it("system mode follows a dark device", () => {
    setPrefersDark(true);

    applyPreferences({ mode: "system", accent: "blue", vibrate: true });

    expect(root.classList.contains("dark")).toBe(true);
  });

  it("system mode follows a light device", () => {
    setPrefersDark(false);

    applyPreferences({ mode: "system", accent: "blue", vibrate: true });

    expect(root.classList.contains("dark")).toBe(false);
  });

  it("an explicit light mode ignores a dark device", () => {
    setPrefersDark(true);

    applyPreferences({ mode: "light", accent: "blue", vibrate: true });

    expect(root.classList.contains("dark")).toBe(false);
  });
});