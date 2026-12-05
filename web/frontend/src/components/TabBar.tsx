export type Tab = "practice" | "profile";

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
    id: "profile",
    label: "Profile",
    path: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4 0-8 2-8 5v2h16v-2c0-3-4-5-8-5z",
  },
];

export default function TabBar({ active, onChange }: Props) {
  return (
    <nav className="border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-stone-800 dark:bg-stone-900">
      <div className="mx-auto flex max-w-md">
        {TABS.map((tab) => {
          const isActive = tab.id === active;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold ${
                isActive
                  ? "text-der dark:text-blue-400"
                  : "text-stone-500 dark:text-stone-400"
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
    </nav>
  );
}