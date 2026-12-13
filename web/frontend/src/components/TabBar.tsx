export type Tab = "practice" | "words" | "rules" | "awards" | "profile";

type Props = {
  active: Tab;
  onChange: (tab: Tab) => void;
};

const TABS: { id: Tab; label: string; path: string }[] = [
  {
    id: "practice",
    label: "Practice",
    path: "M12 3 2 8l10 5 8-4v6h2V8L12 3zM6 12.5v3.5c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.5l-6 3-6-3z",
  },
  {
    id: "words",
    label: "Words",
    path: "M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z",
  },
  {
    id: "rules",
    label: "Rules",
    path: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z",
  },
  {
    id: "awards",
    label: "Awards",
    path: "M7 4h10v4a5 5 0 0 1-10 0V4zM3 5h3v2.5a2 2 0 0 0 1.5 1.9A6 6 0 0 1 6 9a3 3 0 0 1-3-3V5zm18 0h-3v2.5a2 2 0 0 1-1.5 1.9A6 6 0 0 0 18 9a3 3 0 0 0 3-3V5zM11 14h2v3h3v2H8v-2h3v-3z",
  },
  {
    id: "profile",
    label: "Profile",
    path: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z",
  },
];

const KEY_CLASSES =
  "rounded border border-stone-300 px-1.5 py-0.5 font-mono text-xs dark:border-stone-700";

/** Bottom bar on phones, side menu from the md breakpoint (768 px) up. */
export default function TabBar({ active, onChange }: Props) {
  return (
    <nav className="border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:order-first md:flex md:w-56 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:px-3 md:pt-8 md:pb-6 dark:border-stone-800 dark:bg-stone-900">
      <p className="mb-6 hidden px-4 text-2xl font-bold tracking-tight md:block">
        Wort<span className="text-accent-text">W</span>erk
      </p>

      <div className="mx-auto flex max-w-md md:mx-0 md:max-w-none md:flex-col md:gap-1">
        {TABS.map((tab) => {
          const isActive = tab.id === active;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={(event) => {
                onChange(tab.id);

                // After a mouse or touch click, give the keys back to the quiz.
                if (event.detail > 0) {
                  event.currentTarget.blur();
                }
              }}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-4 md:py-3 md:text-base ${
                isActive
                  ? "text-accent-text md:bg-accent/10"
                  : "text-stone-500 md:hover:bg-stone-100 dark:text-stone-400 md:dark:hover:bg-stone-800"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d={tab.path} />
              </svg>
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-auto hidden space-y-2 px-4 text-xs text-stone-500 md:block dark:text-stone-400">
        <p className="font-semibold uppercase tracking-wider">Shortcuts</p>
        <p className="flex items-center gap-1">
          <kbd className={KEY_CLASSES}>1</kbd>
          <kbd className={KEY_CLASSES}>2</kbd>
          <kbd className={KEY_CLASSES}>3</kbd>
          <span className="ml-1">answer</span>
        </p>
        <p className="flex items-center gap-1">
          <kbd className={KEY_CLASSES}>Enter</kbd>
          <span className="ml-1">start / continue</span>
        </p>
      </div>
    </nav>
  );
}