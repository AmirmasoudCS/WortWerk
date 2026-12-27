import { useState } from "react";

import CollectionView from "../components/CollectionView";
import SegmentedControl from "../components/SegmentedControl";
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
      <nav aria-label="Awards view" className="mx-auto w-full max-w-md px-5 pt-4 md:max-w-2xl md:px-8 md:pt-8">
        <SegmentedControl label="View" options={VIEWS} value={view} onChange={setView} />
      </nav>

      {view === "achievements" ? (
        <AchievementsScreen onUnauthorized={onUnauthorized} />
      ) : (
        <CollectionView onUnauthorized={onUnauthorized} />
      )}
    </>
  );
}