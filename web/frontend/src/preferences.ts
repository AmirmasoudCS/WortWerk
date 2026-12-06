export type ThemeMode = "system" | "light" | "dark";

export type Accent =
  | "blue"
  | "purple"
  | "pink"
  | "yellow"
  | "green"
  | "orange"
  | "teal";

export type Preferences = {
  mode: ThemeMode;
  accent: Accent;
  vibrate: boolean;
};

export const THEME_MODES: { id: ThemeMode; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

// `color` is only used for the swatch; the real colours live in index.css.
export const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: "blue", label: "Blue", color: "#1d4ed8" },
  { id: "purple", label: "Purple", color: "#7e22ce" },
  { id: "pink", label: "Pink", color: "#db2777" },
  { id: "yellow", label: "Yellow", color: "#eab308" },
  { id: "green", label: "Green", color: "#047857" },
  { id: "orange", label: "Orange", color: "#c2410c" },
  { id: "teal", label: "Teal", color: "#0f766e" },
];

export const DEFAULT_PREFERENCES: Preferences = {
  mode: "system",
  accent: "blue",
  vibrate: true,
};

const PREFERENCES_KEY = "wortwerk_preferences";

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);

    if (!raw) {
      return DEFAULT_PREFERENCES;
    }

    const data = JSON.parse(raw);

    return {
      mode: THEME_MODES.some((mode) => mode.id === data.mode)
        ? data.mode
        : DEFAULT_PREFERENCES.mode,
      accent: ACCENTS.some((accent) => accent.id === data.accent)
        ? data.accent
        : DEFAULT_PREFERENCES.accent,
      vibrate:
        typeof data.vibrate === "boolean"
          ? data.vibrate
          : DEFAULT_PREFERENCES.vibrate,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(preferences: Preferences): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // The choice simply won't be remembered on this device.
  }
}

export function applyPreferences(preferences: Preferences): void {
  const dark =
    preferences.mode === "dark" ||
    (preferences.mode === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const root = document.documentElement;

  root.classList.toggle("dark", dark);
  root.dataset.accent = preferences.accent;
  root.style.colorScheme = dark ? "dark" : "light";

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#0c0a09" : "#fafaf9");
}