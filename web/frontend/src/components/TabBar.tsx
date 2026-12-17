import Icon from "./Icon";

export type Tab = "practice" | "words" | "quests" | "rules" | "awards" | "profile";

type Props = {
  active: Tab;
  onChange: (tab: Tab) => void;
};

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "practice", label: "Practice", icon: "graduation-cap" },
  { id: "words", label: "Words", icon: "list" },
  { id: "quests", label: "Quests", icon: "flame" },
  { id: "rules", label: "Rules", icon: "lightbulb" },
  { id: "awards", label: "Awards", icon: "trophy" },
  { id: "profile", label: "Profile", icon: "user" },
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
              <Icon name={tab.icon} className="h-6 w-6" />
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