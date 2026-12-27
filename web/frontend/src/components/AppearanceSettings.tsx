import type { Cosmetic } from "../api";
import { ACCENTS, THEME_MODES, UNLOCKABLE_ACCENTS } from "../preferences";
import type { Preferences } from "../preferences";
import Icon from "./Icon";

type Props = {
  preferences: Preferences;
  onChange: (preferences: Preferences) => void;
  // The colours that are unlocked with levels and achievements, from the server.
  unlockable?: Cosmetic[];
};

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

export default function AppearanceSettings({ preferences, onChange, unlockable = [] }: Props) {
  const canVibrate = typeof navigator.vibrate === "function";
  const vibrationOn = canVibrate && preferences.vibrate;

  const extraAccents = UNLOCKABLE_ACCENTS.map((accent) => {
    const item = unlockable.find((cosmetic) => cosmetic.id === accent.id);

    return { ...accent, unlocked: item?.unlocked ?? false, hint: item?.hint ?? "Locked" };
  });
  const lockedAccents = extraAccents.filter((accent) => !accent.unlocked);

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className={SECTION_TITLE_CLASSES}>Appearance</h2>

      <p className="mt-4 text-sm font-medium">Theme</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {THEME_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onChange({ ...preferences, mode: mode.id })}
            aria-pressed={preferences.mode === mode.id}
            className={`rounded-xl py-2.5 font-semibold ${
              preferences.mode === mode.id
                ? "bg-accent text-accent-fg"
                : "bg-stone-100 dark:bg-stone-800"
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm font-medium">Colour</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {ACCENTS.map((accent) => (
          <button
            key={accent.id}
            type="button"
            onClick={() => onChange({ ...preferences, accent: accent.id })}
            aria-label={accent.label}
            aria-pressed={preferences.accent === accent.id}
            className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-white dark:ring-offset-stone-900 ${
              preferences.accent === accent.id
                ? "ring-2 ring-stone-900 dark:ring-white"
                : ""
            }`}
            style={{ backgroundColor: accent.color }}
          />
        ))}
        {extraAccents.map((accent) =>
          accent.unlocked ? (
            <button
              key={accent.id}
              type="button"
              onClick={() => onChange({ ...preferences, accent: accent.id })}
              aria-label={accent.label}
              aria-pressed={preferences.accent === accent.id}
              className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-white dark:ring-offset-stone-900 ${
                preferences.accent === accent.id
                  ? "ring-2 ring-stone-900 dark:ring-white"
                  : ""
              }`}
              style={{ backgroundColor: accent.color }}
            />
          ) : (
            <button
              key={accent.id}
              type="button"
              disabled
              aria-label={`${accent.label} (locked)`}
              className="grid h-10 w-10 place-items-center rounded-full text-white opacity-40"
              style={{ backgroundColor: accent.color }}
            >
              <Icon name="lock" className="h-4 w-4" />
            </button>
          ),
        )}
      </div>

      {lockedAccents.length > 0 && (
        <ul aria-label="Locked colours" className="mt-3 space-y-1 text-xs text-stone-500 dark:text-stone-400">
          {lockedAccents.map((accent) => (
            <li key={accent.id}>
              <span className="font-medium">{accent.label}:</span> {accent.hint}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Vibrate on wrong answers</p>
          {!canVibrate && (
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Not supported on this device (iPhone and iPad browsers don't allow it).
            </p>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-label="Vibrate on wrong answers"
          aria-checked={vibrationOn}
          disabled={!canVibrate}
          onClick={() => onChange({ ...preferences, vibrate: !preferences.vibrate })}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-40 ${
            vibrationOn ? "bg-accent" : "bg-stone-300 dark:bg-stone-700"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              vibrationOn ? "translate-x-5" : ""
            }`}
          />
        </button>
      </div>
    </section>
  );
}