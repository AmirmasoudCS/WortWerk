/// <reference types="node" />
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

type Rgb = [number, number, number];

// The stylesheet is read directly (test.css is off, so CSS imports would be empty).
// The tests run from web/frontend, both on your machine and in CI.
const css = readFileSync("src/index.css", "utf-8");

const MINIMUM = 4.5; // WCAG AA for normal text

const LIGHT_PAGE = "#fafaf9";
const DARK_PAGE = "#0c0a09";
const DARK_CARD = "#1c1917";

function toRgb(hex: string): Rgb {
  const value = hex.replace("#", "");

  return [0, 2, 4].map((start) => parseInt(value.slice(start, start + 2), 16)) as Rgb;
}

function luminance([red, green, blue]: Rgb): number {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const value = channel / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: Rgb, second: Rgb): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
}

/** Mix like CSS color-mix(in srgb, colour share%, base). */
function mix(colour: Rgb, base: Rgb, share: number): Rgb {
  return colour.map((channel, index) => channel * share + base[index] * (1 - share)) as Rgb;
}

type Accent = {
  fill: string;
  foreground: string;
  lightText: string;
  darkText: string;
};

function readAccents(): Record<string, Accent> {
  const accents: Record<string, Accent> = {};
  const hexOf = (block: string, name: string) =>
    new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1];

  for (const match of css.matchAll(/html\[data-accent="(\w+)"\]\s*\{([^}]*)\}/g)) {
    accents[match[1]] = {
      fill: hexOf(match[2], "accent") ?? "",
      foreground: hexOf(match[2], "accent-fg") ?? "#ffffff",
      lightText: hexOf(match[2], "accent-text") ?? "",
      darkText: "",
    };
  }

  for (const match of css.matchAll(/html\.dark\[data-accent="(\w+)"\]\s*\{([^}]*)\}/g)) {
    accents[match[1]].darkText = hexOf(match[2], "accent-text") ?? "";
  }

  return accents;
}

describe("theme contrast", () => {
  const accents = readAccents();

  it("finds every accent colour", () => {
    expect(Object.keys(accents).length).toBeGreaterThanOrEqual(12);

    for (const accent of Object.values(accents)) {
      expect(accent.fill).not.toBe("");
      expect(accent.lightText).not.toBe("");
      expect(accent.darkText).not.toBe("");
    }
  });

  it.each(Object.entries(accents))("%s: text on the accent fill is readable", (_, accent) => {
    expect(contrast(toRgb(accent.foreground), toRgb(accent.fill))).toBeGreaterThanOrEqual(MINIMUM);
  });

  it.each(Object.entries(accents))("%s: accent text is readable in the light theme", (_, accent) => {
    const page = mix(toRgb(accent.fill), toRgb(LIGHT_PAGE), 0.06);
    const text = toRgb(accent.lightText);

    expect(contrast(text, page)).toBeGreaterThanOrEqual(MINIMUM);
    expect(contrast(text, [255, 255, 255])).toBeGreaterThanOrEqual(MINIMUM);
  });

  it.each(Object.entries(accents))("%s: accent text is readable in the dark theme", (_, accent) => {
    const page = mix(toRgb(accent.fill), toRgb(DARK_PAGE), 0.12);
    const text = toRgb(accent.darkText);

    expect(contrast(text, page)).toBeGreaterThanOrEqual(MINIMUM);
    expect(contrast(text, toRgb(DARK_CARD))).toBeGreaterThanOrEqual(MINIMUM);
  });

  it("placeholder text is readable on inputs in both themes", () => {
    expect(contrast(toRgb("#78716c"), [255, 255, 255])).toBeGreaterThanOrEqual(MINIMUM);
    expect(contrast(toRgb("#a8a29e"), toRgb(DARK_CARD))).toBeGreaterThanOrEqual(MINIMUM);
    expect(css).toContain("::placeholder");
  });
});