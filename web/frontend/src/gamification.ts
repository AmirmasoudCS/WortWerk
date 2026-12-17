import type {
  Achievement,
  AchievementGroup,
  AchievementTier,
  Award,
  GamificationSummary,
  PointParts,
  PointSource,
  UnlockedAchievement,
} from "./api";

export const POINT_SOURCES: PointSource[] = [
  "first_answers",
  "reviews",
  "extra_practice",
  "mastery",
  "rounds",
  "quests",
];

// Short names, used right after an answer ("+10 First answer").
export const SOURCE_LABELS: Record<PointSource, string> = {
  first_answers: "First answer",
  reviews: "Review",
  extra_practice: "Extra practice",
  mastery: "Mastered!",
  rounds: "Round bonus",
  quests: "Daily quest",
};

// Names for totals ("First answers 130").
export const SOURCE_TITLES: Record<PointSource, string> = {
  first_answers: "First answers",
  reviews: "Reviews",
  extra_practice: "Extra practice",
  mastery: "Mastery bonuses",
  rounds: "Rounds",
  quests: "Daily quests",
};

const NUMBER_FORMAT = new Intl.NumberFormat("en-GB");

/** A number with thousands separators, e.g. 1,240. */
export function formatPoints(points: number): string {
  return NUMBER_FORMAT.format(points);
}

/** What an answer earned in words, e.g. "Review · Mastered!". */
export function describeAward(award: Award): string {
  return POINT_SOURCES.filter((source) => (award.parts[source] ?? 0) > 0)
    .map((source) => SOURCE_LABELS[source])
    .join(" · ");
}

/** How far through the current level the user is, from 0 to 100. */
export function levelPercent(summary: GamificationSummary): number {
  const size = summary.next_level_at - summary.level_start;

  if (size <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, (summary.points_into_level / size) * 100));
}

/** Adds up the points of several awards, source by source. */
export function sumParts(awards: Award[]): PointParts {
  const total: PointParts = {};

  for (const award of awards) {
    for (const source of POINT_SOURCES) {
      const points = award.parts[source] ?? 0;

      if (points > 0) {
        total[source] = (total[source] ?? 0) + points;
      }
    }
  }

  return total;
}

/** All the points of several awards. */
export function sumPoints(awards: Award[]): number {
  return awards.reduce((sum, award) => sum + award.points_earned, 0);
}

export type AchievementFilter = "all" | "unlocked" | "locked";

export const TIER_LABELS: Record<string, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
};

/** The tier as text, or an empty string for achievements without tiers. */
export function tierLabel(tier: AchievementTier): string {
  return tier ? TIER_LABELS[tier] : "";
}

/** The achievements that match the filter. */
export function filterAchievements(
  achievements: Achievement[],
  filter: AchievementFilter,
): Achievement[] {
  if (filter === "all") {
    return achievements;
  }

  return achievements.filter((achievement) =>
    filter === "unlocked" ? achievement.unlocked : !achievement.unlocked,
  );
}

/** Groups achievements in the order of the groups. Empty groups are left out. */
export function groupAchievements(
  groups: AchievementGroup[],
  achievements: Achievement[],
): { group: AchievementGroup; achievements: Achievement[] }[] {
  return groups
    .map((group) => ({
      group,
      achievements: achievements.filter((achievement) => achievement.group === group.id),
    }))
    .filter((entry) => entry.achievements.length > 0);
}

/** How far a locked achievement is, from 0 to 100. */
export function achievementPercent(achievement: Achievement): number {
  if (achievement.unlocked) {
    return 100;
  }

  if (achievement.target <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, (achievement.value / achievement.target) * 100));
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? formatPoints(value) : value.toFixed(1);
}

/** Progress as text, e.g. "37 of 100" or "87.5% of 90%". */
export function describeAchievementProgress(achievement: Achievement): string {
  const { unit } = achievement;

  return `${formatNumber(achievement.value)}${unit} of ${formatNumber(achievement.target)}${unit}`;
}

/** The day an achievement was unlocked, in the viewer's time zone, e.g. "10 Dec 2026". */
export function formatUnlockDate(iso: string, timeZone?: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(date);
}

/** The achievements unlocked by several awards, each one once. */
export function collectAchievements(awards: Award[]): UnlockedAchievement[] {
  const seen = new Set<string>();
  const collected: UnlockedAchievement[] = [];

  for (const award of awards) {
    for (const achievement of award.achievements) {
      if (!seen.has(achievement.id)) {
        seen.add(achievement.id);
        collected.push(achievement);
      }
    }
  }

  return collected;
}