import type { Quest } from "../api";
import Icon from "./Icon";

type Props = {
  label: string;
  quests: Quest[];
};

/** Quests as a checklist; the server ticks them, so the boxes are read-only. */
export default function QuestList({ label, quests }: Props) {
  return (
    <ul aria-label={label} className="space-y-2">
      {quests.map((quest) => (
        <li
          key={quest.id}
          className={`flex items-center gap-3 text-sm ${quest.done ? "opacity-50" : ""}`}
        >
          <span
            role="checkbox"
            aria-checked={quest.done}
            aria-disabled="true"
            aria-label={quest.name}
            className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 ${
              quest.done
                ? "border-accent bg-accent text-accent-fg"
                : "border-stone-300 dark:border-stone-600"
            }`}
          >
            {quest.done && <Icon name="check" className="h-3.5 w-3.5" />}
          </span>
          <span className={`min-w-0 flex-1 ${quest.done ? "line-through" : ""}`}>
            {quest.name}
          </span>
          <span className="shrink-0">
            {quest.done ? `+${quest.points}` : `${quest.value} / ${quest.target}`}
          </span>
        </li>
      ))}
    </ul>
  );
}