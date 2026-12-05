export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const ROUND_SIZES = [5, 10, 20, 30];

export type RoundSettings = {
  size: number;
  levels: string[];
};

export const DEFAULT_SETTINGS: RoundSettings = {
  size: 10,
  levels: [],
};

const SETTINGS_KEY = "wortwerk_settings";

export function loadSettings(): RoundSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);

    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const data = JSON.parse(raw);

    return {
      size: ROUND_SIZES.includes(data.size) ? data.size : DEFAULT_SETTINGS.size,
      levels: Array.isArray(data.levels)
        ? LEVELS.filter((level) => data.levels.includes(level))
        : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: RoundSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Settings simply won't be remembered on this device.
  }
}