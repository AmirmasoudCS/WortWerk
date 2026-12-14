import type { Cosmetic, CosmeticBrief, CosmeticType } from "./api";

// Banner colours by id. Complete class names, so Tailwind finds them.
// None of them uses the colours of der, die and das.
export const BANNER_STYLES: Record<string, string> = {
  dawn: "from-amber-200 via-rose-200 to-sky-200 dark:from-amber-900 dark:via-rose-900 dark:to-sky-900",
  meadow: "from-lime-200 via-emerald-200 to-teal-200 dark:from-lime-900 dark:via-emerald-900 dark:to-teal-900",
  ocean: "from-sky-300 via-cyan-300 to-indigo-300 dark:from-sky-900 dark:via-cyan-900 dark:to-indigo-900",
  sunset: "from-orange-300 via-pink-300 to-purple-300 dark:from-orange-900 dark:via-pink-900 dark:to-purple-900",
  aurora: "from-emerald-300 via-teal-300 to-violet-400 dark:from-emerald-900 dark:via-teal-900 dark:to-violet-900",
  midnight: "from-slate-700 via-indigo-800 to-slate-900 dark:from-slate-800 dark:via-indigo-950 dark:to-slate-950",
};

/** The colours of a banner; an unknown banner looks like the free one. */
export function bannerStyle(id: string): string {
  return BANNER_STYLES[id] ?? BANNER_STYLES.dawn;
}

export const COSMETIC_SECTIONS: CosmeticType[] = ["title", "emblem", "banner", "accent"];

export const SECTION_TITLES: Record<CosmeticType, string> = {
  title: "Titles",
  emblem: "Emblems",
  banner: "Banners",
  accent: "Colours",
};

// Used in sentences: "New title unlocked: Wortsammler".
export const TYPE_NAMES: Record<CosmeticType, string> = {
  title: "title",
  emblem: "emblem",
  banner: "banner",
  accent: "colour",
};

export function itemsOfType(items: Cosmetic[], type: CosmeticType): Cosmetic[] {
  return items.filter((item) => item.type === type);
}

export function countUnlocked(items: Cosmetic[]): number {
  return items.filter((item) => item.unlocked).length;
}

/** The sentence shown when something new is unlocked. */
export function describeNewCosmetic(cosmetic: CosmeticBrief): string {
  return `New ${TYPE_NAMES[cosmetic.type]} unlocked: ${cosmetic.name}`;
}

/** The new things unlocked by several awards, each one once. */
export function collectCosmetics(awards: { cosmetics: CosmeticBrief[] }[]): CosmeticBrief[] {
  const seen = new Set<string>();
  const collected: CosmeticBrief[] = [];

  for (const award of awards) {
    for (const cosmetic of award.cosmetics) {
      if (!seen.has(cosmetic.id)) {
        seen.add(cosmetic.id);
        collected.push(cosmetic);
      }
    }
  }

  return collected;
}