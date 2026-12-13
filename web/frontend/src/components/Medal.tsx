import type { AchievementTier } from "../api";

type Props = {
  group: string;
  tier: AchievementTier;
  locked?: boolean;
  size?: "xs" | "md";
};

// One symbol for each group of achievements.
export const GROUP_ICONS: Record<string, string> = {
  answers: "✍️",
  mastery: "🧠",
  vocabulary: "📚",
  accuracy: "🎯",
  rounds: "🏁",
  articles: "🔤",
  comebacks: "💪",
  levels: "⭐",
};

// The metal of the medal. Achievements without tiers use the accent colour.
const TIER_COLORS: Record<string, string> = {
  bronze: "from-amber-600 to-orange-800",
  silver: "from-stone-300 to-stone-500",
  gold: "from-yellow-300 to-amber-500",
};

const SIZE_CLASSES = {
  xs: "h-8 w-8 text-base",
  md: "h-14 w-14 text-2xl",
};

/** A round medal with the symbol of the achievement's group. Decoration only. */
export default function Medal({ group, tier, locked = false, size = "md" }: Props) {
  const colors = locked
    ? "bg-stone-200 grayscale opacity-60 dark:bg-stone-700"
    : `bg-gradient-to-br shadow-sm ring-2 ring-white/60 dark:ring-white/10 ${
        tier ? TIER_COLORS[tier] : "from-accent to-accent/60"
      }`;

  return (
    <div
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full ${SIZE_CLASSES[size]} ${colors}`}
    >
      {GROUP_ICONS[group] ?? "★"}
    </div>
  );
}