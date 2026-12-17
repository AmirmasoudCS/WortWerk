import type { GamificationSummary } from "../api";
import {
  POINT_SOURCES,
  SOURCE_TITLES,
  formatPoints,
  levelPercent,
} from "../gamification";

type Props = {
  summary: GamificationSummary;
};

const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

export default function LevelCard({ summary }: Props) {
  const percent = levelPercent(summary);
  const nextLevel = summary.level + 1;

  return (
    <section className="rounded-2xl border border-stone-200 bg-gradient-to-br from-accent/15 via-white to-white p-5 dark:border-stone-800 dark:via-stone-900 dark:to-stone-900">
      <h2 className={SECTION_TITLE_CLASSES}>Level and points</h2>

      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <svg
            viewBox="0 0 80 80"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`Level ${summary.level}, ${Math.round(percent)}% of the way to level ${nextLevel}`}
          >
            <circle
              cx="40"
              cy="40"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="7"
              className="stroke-stone-200 dark:stroke-stone-700"
            />
            <circle
              cx="40"
              cy="40"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${(percent / 100) * RING_LENGTH} ${RING_LENGTH}`}
              className="stroke-accent"
            />
          </svg>
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col items-center justify-center"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Level
            </span>
            <span className="text-2xl font-bold leading-none">{summary.level}</span>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-3xl font-bold tabular-nums">
            {formatPoints(summary.points)}{" "}
            <span className="text-base font-semibold text-stone-500 dark:text-stone-400">
              points
            </span>
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {formatPoints(summary.points_to_next)} points to level {nextLevel}
          </p>
        </div>
      </div>

      <h3 className="mt-6 text-sm font-semibold text-stone-500 dark:text-stone-400">
        Where your points come from
      </h3>
      <ul aria-label="Points by source" className="mt-2 space-y-2">
        {POINT_SOURCES.map((source) => {
          const points = summary.breakdown[source] ?? 0;
          const share = summary.points > 0 ? (points / summary.points) * 100 : 0;

          return (
            <li key={source}>
              <div className="flex items-center justify-between text-sm">
                <span>{SOURCE_TITLES[source]}</span>
                <span className="font-semibold tabular-nums">{formatPoints(points)}</span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
              >
                <div
                  className="h-full rounded-full bg-accent/70"
                  style={{ width: `${share}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <details className="mt-5">
        <summary className="cursor-pointer text-sm font-semibold text-accent-text">
          How points work
        </summary>
        <ul aria-label="How points are earned" className="mt-3 space-y-2 text-sm">
          {summary.rules.map((rule) => (
            <li key={rule.source}>
              <span className="font-medium">{rule.label}:</span>{" "}
              <span className="text-stone-500 dark:text-stone-400">{rule.points}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
          A wrong answer never costs points. Each level needs a few more points than the
          one before.
        </p>
      </details>
    </section>
  );
}