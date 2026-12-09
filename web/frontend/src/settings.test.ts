import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
} from "./settings";

const KEY = "wortwerk_settings";

describe("round settings", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("uses the defaults when nothing is saved", () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({ size: 10, levels: [] });
  });

  it("remembers saved settings", () => {
    saveSettings({ size: 20, levels: ["A1", "B1"] });

    expect(loadSettings()).toEqual({ size: 20, levels: ["A1", "B1"] });
  });

  it("falls back to the default size for an unknown value", () => {
    localStorage.setItem(KEY, JSON.stringify({ size: 7, levels: [] }));

    expect(loadSettings().size).toBe(10);
  });

  it("keeps only known levels, in order", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ size: 10, levels: ["C1", "X9", "A2"] }),
    );

    expect(loadSettings().levels).toEqual(["A2", "C1"]);
  });

  it("ignores levels that are not a list", () => {
    localStorage.setItem(KEY, JSON.stringify({ size: 10, levels: "A1" }));

    expect(loadSettings().levels).toEqual([]);
  });

  it("falls back to the defaults for corrupted data", () => {
    localStorage.setItem(KEY, "{not json");

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("does not crash when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings({ size: 5, levels: [] })).not.toThrow();
  });
});