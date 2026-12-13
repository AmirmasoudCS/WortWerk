import type { Award, GamificationSummary, PointParts, PointSource } from "./api";

export const POINT_SOURCES: PointSource[] = [
  "first_answers",
  "reviews",
  "extra_practice",
  "mastery",
  "rounds",
];

// Short names, used right after an answer ("+10 First answer").
export const SOURCE_LABELS: Record<PointSource, string> = {
  first_answers: "First answer",
  reviews: "Review",
  extra_practice: "Extra practice",
  mastery: "Mastered!",
  rounds: "Round bonus",
};

// Names for totals ("First answers 130").
export const SOURCE_TITLES: Record<PointSource, string> = {
  first_answers: "First answers",
  reviews: "Reviews",
  extra_practice: "Extra practice",
  mastery: "Mastery bonuses",
  rounds: "Rounds",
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