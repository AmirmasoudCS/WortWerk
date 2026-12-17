import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, getAchievements } from "../api";
import type { Achievement, AchievementsData } from "../api";
import Medal from "../components/Medal";
import {
  achievementPercent,
  describeAchievementProgress,
  filterAchievements,
  formatUnlockDate,
  groupAchievements,
  tierLabel,
} from "../gamification";
import type { AchievementFilter } from "../gamification";

type Phase = "loading" | "ready" | "error";

type Props = {
  onUnauthorized: () => void;
};

type CardProps = {
  achievement: Achievement;
};

function AchievementCard({ achievement }: CardProps) {
  const tier = tierLabel(achievement.tier);
  const percent = achievementPercent(achievement);

  return (
    <article
      aria-label={achievement.name}
      className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
    >
      <Medal group={achievement.group} tier={achievement.tier} locked={!achievement.unlocked} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-bold">{achievement.name}</h3>
          {tier && (
            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {tier}
            </span>
          )}
        </div>

        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">
          {achievement.description}
        </p>

        {achievement.unlocked ? (
          <p className="mt-2 text-xs font-semibold text-accent-text">
            Unlocked
            {achievement.unlocked_at && ` ${formatUnlockDate(achievement.unlocked_at)}`}
          </p>
        ) : (
          <div className="mt-2">
            <div
              role="progressbar"
              aria-label={`${achievement.name} progress`}
              aria-valuemin={0}
              aria-valuemax={achievement.target}
              aria-valuenow={Math.min(achievement.value, achievement.target)}
              className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
            >
              <div
                className="h-full rounded-full bg-accent/70"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {describeAchievementProgress(achievement)}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

export default function AchievementsScreen({ onUnauthorized }: Props) {
  const [data, setData] = useState<AchievementsData | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<AchievementFilter>("all");

  const load = useCallback(async () => {
    setPhase("loading");
    setError("");

    try {
      setData(await getAchievements());
      setPhase("ready");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setPhase("error");
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(
    () =>
      data
        ? groupAchievements(data.groups, filterAchievements(data.achievements, filter))
        : [],
    [data, filter],
  );

  const filters: { id: AchievementFilter; label: string }[] = data
    ? [
        { id: "all", label: `All (${data.total})` },
        { id: "unlocked", label: `Unlocked (${data.unlocked})` },
        { id: "locked", label: `Locked (${data.total - data.unlocked})` },
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-6 md:max-w-2xl md:px-8 md:py-8">
      <h1 className="text-2xl font-bold">Achievements</h1>

      {phase === "loading" && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
          Loading achievements…
        </p>
      )}

      {phase === "error" && (
        <div className="mt-6 space-y-3 text-center">
          <p role="alert" className="font-medium text-die dark:text-rose-400">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl bg-accent px-5 py-3 font-semibold text-accent-fg active:scale-95"
          >
            Try again
          </button>
        </div>
      )}

      {phase === "ready" && data && data.total === 0 && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
          There are no achievements yet.
        </p>
      )}

      {phase === "ready" && data && data.total > 0 && (
        <>
          <section className="mt-4 rounded-2xl border border-stone-200 bg-gradient-to-br from-accent/15 via-white to-white p-5 dark:border-stone-800 dark:via-stone-900 dark:to-stone-900">
            <p className="text-3xl font-bold tabular-nums">
              {data.unlocked}{" "}
              <span className="text-base font-semibold text-stone-500 dark:text-stone-400">
                of {data.total} unlocked
              </span>
            </p>
            <div
              role="progressbar"
              aria-label="Achievements unlocked"
              aria-valuemin={0}
              aria-valuemax={data.total}
              aria-valuenow={data.unlocked}
              className="mt-3 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
            >
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${(data.unlocked / data.total) * 100}%` }}
              />
            </div>
          </section>

          <div role="group" aria-label="Show" className="mt-4 flex flex-wrap gap-2">
            {filters.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={filter === option.id}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold active:scale-95 ${
                  filter === option.id
                    ? "bg-accent text-accent-fg"
                    : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {groups.length === 0 && (
            <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
              {filter === "unlocked"
                ? "Nothing unlocked yet. Practise a round to get started."
                : "Everything is unlocked. Well done!"}
            </p>
          )}

          <div className="mt-6 space-y-8">
            {groups.map(({ group, achievements }) => (
              <section key={group.id} aria-labelledby={`achievements-${group.id}`}>
                <h2
                  id={`achievements-${group.id}`}
                  className="flex items-baseline gap-2 text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400"
                >
                  {group.title}
                  <span className="font-normal normal-case tracking-normal">
                    {achievements.filter((achievement) => achievement.unlocked).length}/
                    {achievements.length}
                  </span>
                </h2>
                <div className="mt-3 space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                  {achievements.map((achievement) => (
                    <AchievementCard key={achievement.id} achievement={achievement} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}