import { useState } from "react";

import SegmentedControl from "../components/SegmentedControl";
import RulesScreen from "./RulesScreen";
import WordsScreen from "./WordsScreen";

type View = "list" | "rules";

type Props = {
  onUnauthorized: () => void;
};

const VIEWS: { id: View; label: string }[] = [
  { id: "list", label: "Word list" },
  { id: "rules", label: "Ending rules" },
];

/** The Words tab: the word list and the ending rules behind the hints. */
export default function WordsHubScreen({ onUnauthorized }: Props) {
  const [view, setView] = useState<View>("list");

  return (
    <>
      <nav aria-label="Words view" className="mx-auto w-full max-w-md px-5 pt-4 md:max-w-2xl md:px-8 md:pt-8">
        <SegmentedControl label="View" options={VIEWS} value={view} onChange={setView} />
      </nav>

      {view === "list" ? (
        <WordsScreen onUnauthorized={onUnauthorized} />
      ) : (
        <RulesScreen onUnauthorized={onUnauthorized} />
      )}
    </>
  );
}