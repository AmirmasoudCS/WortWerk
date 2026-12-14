import { useState } from "react";

import CollectionView from "../components/CollectionView";
import AchievementsScreen from "./AchievementsScreen";

type View = "achievements" | "collection";

type Props = {
  onUnauthorized: () => void;
};

const VIEWS: { id: View; label: string }[] = [
  { id: "achievements", label: "Achievements" },
  { id: "collection", label: "Collection" },
];

/** The Awards tab: your achievements, and what you unlocked with them. */
export default function AwardsScreen({ onUnauthorized }: Props) {
  const [view, setView] = useState<View>("achievements");

  return (
    <>
      <div className="mx-auto w-full max-w-md px-5 pt-4 md:max-w-2xl md:px-8 md:pt-8">
        <div role="group" aria-label="View" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
          {VIEWS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setView(option.id)}
              aria-pressed={view === option.id}
              className={`rounded-lg py-2 text-sm font-semibold ${
                view === option.id
                  ? "bg-white shadow-sm dark:bg-stone-700"
                  : "text-stone-500 dark:text-stone-400"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {view === "achievements" ? (
        <AchievementsScreen onUnauthorized={onUnauthorized} />
      ) : (
        <CollectionView onUnauthorized={onUnauthorized} />
      )}
    </>
  );
}