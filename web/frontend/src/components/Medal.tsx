import type { AchievementTier } from "../api";
import Icon from "./Icon";

type Props = {
  group: string;
  tier: AchievementTier;
  locked?: boolean;
  size?: "xs" | "md";
};

// The icon of each group of achievements.
export const GROUP_ICONS: Record<string, string> = {
  answers: "pen-line",
  mastery: "brain",
  consistency: "flame",
  vocabulary: "book-open",
  accuracy: "target",
  rounds: "flag",
  articles: "languages",
  comebacks: "dumbbell",
  levels: "star",
};

// The metal of the medal. Achievements without tiers use the accent colour.
const TIER_COLORS: Record<string, string> = {
  bronze: "from-amber-600 to-orange-800 text-white",
  silver: "from-stone-300 to-stone-500 text-white",
  gold: "from-yellow-300 to-amber-500 text-white",
};

const PLAIN_COLORS = "from-accent to-accent/60 text-accent-fg";

const SIZE_CLASSES = {
  xs: "h-8 w-8",
  md: "h-14 w-14",
};

const ICON_SIZE_CLASSES = {
  xs: "h-4 w-4",
  md: "h-7 w-7",
};

/** A round medal with the icon of the achievement's group. Decoration only. */
export default function Medal({ group, tier, locked = false, size = "md" }: Props) {
  const colors = locked
    ? "bg-stone-200 text-stone-500 opacity-70 dark:bg-stone-700 dark:text-stone-400"
    : `bg-gradient-to-br shadow-sm ring-2 ring-white/60 dark:ring-white/10 ${
        tier ? TIER_COLORS[tier] : PLAIN_COLORS
      }`;

  return (
    <div
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full ${SIZE_CLASSES[size]} ${colors}`}
    >
      <Icon name={GROUP_ICONS[group] ?? "star"} className={ICON_SIZE_CLASSES[size]} />
    </div>
  );
}