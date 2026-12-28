import { useCallback, useEffect, useState } from "react";

import {
  ApiError,
  ARTICLES,
  getActivity,
  getCosmetics,
  getForecast,
  getGamification,
  getMixups,
  getRoundHistory,
  getSummary,
  getWeakWords,
} from "../api";
import type {
  ActivityDay,
  AnswerCounts,
  CosmeticsData,
  Forecast,
  GamificationSummary,
  Mixups,
  RoundHistoryData,
  Summary,
  User,
  WeakWord,
} from "../api";
import AccountSettings from "../components/AccountSettings";
import PrivacyPolicy from "../components/PrivacyPolicy";
import RecoveryCodeSettings from "../components/RecoveryCodeSettings";
import AppearanceSettings from "../components/AppearanceSettings";
import ForecastCard from "../components/ForecastCard";
import DailyCard from "../components/DailyCard";
import LevelCard from "../components/LevelCard";
import ProfileHeader from "../components/ProfileHeader";
import MixupsCard from "../components/MixupsCard";
import RoundHistory from "../components/RoundHistory";
import { formatSeconds } from "../format";
import type { Preferences } from "../preferences";
import { LEVELS, ROUND_SIZES } from "../settings";
import type { RoundSettings } from "../settings";
import { ARTICLE_BARS, ARTICLE_STYLES } from "../theme";

const ACTIVITY_DAYS = 14;
const WEAK_WORD_LIMIT = 5;
const ROUND_HISTORY_LIMIT = 10;

const CARD_CLASSES =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

type ChartMode = "answers" | "speed";

type ProfileData = {
  summary: Summary;
  activity: ActivityDay[];
  weakWords: WeakWord[];
  rounds: RoundHistoryData;
  forecast: Forecast;
  mixups: Mixups;
  gamification: GamificationSummary;
  cosmetics: CosmeticsData;
};

type Props = {
  user: User;
  settings: RoundSettings;
  preferences: Preferences;
  onSettingsChange: (settings: RoundSettings) => void;
  onPreferencesChange: (preferences: Preferences) => void;
  onPracticeWeak: () => void;
  onLogout: () => void;
};

function percent(counts: AnswerCounts): number | null {
  return counts.attempts > 0
    ? Math.round((counts.correct / counts.attempts) * 100)
    : null;
}

function lastDays(count: number): string[] {
  const now = new Date();
  const days: string[] = [];

  for (let offset = count - 1; offset >= 0; offset--) {
    const day = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset),
    );

    days.push(day.toISOString().slice(0, 10));
  }

  return days;
}

function memberSince(createdAt: string | null): string {
  if (!createdAt) {
    return "";
  }

  const date = new Date(createdAt.replace(" ", "T") + "Z");

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("en", { month: "long", year: "numeric" });
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <p className="text-3xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{label}</p>
    </div>
  );
}

export default function ProfileScreen({
  user,
  settings,
  preferences,
  onSettingsChange,
  onPreferencesChange,
  onPracticeWeak,
  onLogout,
}: Props) {
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState("");
  const [chartMode, setChartMode] = useState<ChartMode>("answers");

  const load = useCallback(async () => {
    setError("");

    try {
      const [summary, activity, weakWords, rounds, forecast, mixups, gamification, cosmetics] =
        await Promise.all([
          getSummary(),
          getActivity(ACTIVITY_DAYS),
          getWeakWords(WEAK_WORD_LIMIT),
          getRoundHistory(ROUND_HISTORY_LIMIT),
          getForecast(),
          getMixups(),
          getGamification(),
          getCosmetics(),
        ]);

      setData({ summary, activity, weakWords, rounds, forecast, mixups, gamification, cosmetics });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onLogout();
        return;
      }

      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    }
  }, [onLogout]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleLevel(level: string) {
    const levels = settings.levels.includes(level)
      ? settings.levels.filter((item) => item !== level)
      : LEVELS.filter((item) => item === level || settings.levels.includes(item));

    onSettingsChange({ ...settings, levels });
  }

  const since = memberSince(user.created_at);

  return (
    <main className="mx-auto w-full max-w-md space-y-5 md:max-w-2xl px-5 pt-5 pb-8">
      <ProfileHeader
        user={user}
        since={since}
        cosmetics={data ? data.cosmetics.active : null}
      />

      {error && (
        <section className={`${CARD_CLASSES} text-center`}>
          <p role="alert" className="text-die dark:text-rose-400">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 rounded-xl bg-stone-200 px-6 py-2.5 font-semibold dark:bg-stone-800"
          >
            Try again
          </button>
        </section>
      )}

      {!error && data === null && (
        <p className="py-10 text-center text-stone-500 dark:text-stone-400">
          Loading your progress…
        </p>
      )}

      {data !== null && <DailyCard />}

      {data !== null && <LevelCard summary={data.gamification} />}

      {data !== null && data.summary.attempts === 0 && (
        <section className={`${CARD_CLASSES} text-center text-stone-500 dark:text-stone-400`}>
          Practise a round and your progress will show up here.
        </section>
      )}

      {data !== null && data.summary.attempts > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatTile label="Accuracy" value={`${Math.round(data.summary.accuracy)}%`} />
            <StatTile
              label="Avg answer time"
              value={formatSeconds(data.summary.avg_response_ms)}
            />
            <StatTile label="Answers given" value={String(data.summary.attempts)} />
            <StatTile
              label="Words seen"
              value={`${data.summary.words_seen}/${data.summary.words_total}`}
            />
            <StatTile label="Words mastered" value={String(data.summary.words_mastered)} />
          </div>

          <ForecastCard forecast={data.forecast} />

          <section className={CARD_CLASSES}>
            <h2 className={SECTION_TITLE_CLASSES}>Mastery</h2>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
              <div
                className="h-full rounded-full bg-das"
                style={{
                  width: `${
                    data.summary.words_total > 0
                      ? (data.summary.words_mastered / data.summary.words_total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              {data.summary.words_mastered} of {data.summary.words_total} words
              answered correctly three times in a row.
            </p>
          </section>

          <section className={CARD_CLASSES}>
            <h2 className={SECTION_TITLE_CLASSES}>Accuracy and speed by article</h2>
            <div className="mt-4 space-y-3">
              {ARTICLES.map((article) => {
                const counts = data.summary.by_article[article];
                const value = percent(counts);

                return (
                  <div key={article} className="flex items-center gap-3">
                    <span
                      className={`w-12 rounded-md py-0.5 text-center text-sm font-bold ${ARTICLE_STYLES[article]}`}
                    >
                      {article}
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <div
                        className={`h-full rounded-full ${ARTICLE_BARS[article]}`}
                        style={{ width: `${value ?? 0}%` }}
                      />
                    </div>
                    <span
                      className="w-28 text-right text-sm tabular-nums text-stone-500 dark:text-stone-400"
                      title={`${counts.attempts} answers`}
                    >
                      {value === null ? "–" : `${value}%`} · {formatSeconds(counts.avg_ms)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <MixupsCard mixups={data.mixups} />

          <section className={CARD_CLASSES}>
            <h2 className={SECTION_TITLE_CLASSES}>Accuracy by level</h2>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {LEVELS.map((level) => {
                const counts = data.summary.by_level[level];
                const value = counts ? percent(counts) : null;

                return (
                  <div
                    key={level}
                    className="rounded-xl bg-stone-100 px-3 py-2 text-center dark:bg-stone-800"
                  >
                    <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                      {level}
                    </p>
                    <p className="text-lg font-bold">
                      {value === null ? "–" : `${value}%`}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={CARD_CLASSES}>
            <div className="flex items-center justify-between">
              <h2 className={SECTION_TITLE_CLASSES}>Last {ACTIVITY_DAYS} days</h2>
              <div className="flex gap-1 rounded-xl bg-stone-100 p-1 text-sm font-semibold dark:bg-stone-800">
                {(["answers", "speed"] as ChartMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartMode(mode)}
                    aria-pressed={chartMode === mode}
                    className={`rounded-lg px-3 py-1 capitalize ${
                      chartMode === mode
                        ? "bg-white shadow-sm dark:bg-stone-700"
                        : "text-stone-500 dark:text-stone-400"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <ActivityChart activity={data.activity} mode={chartMode} />
          </section>

          {data.weakWords.length > 0 && (
            <section className={CARD_CLASSES}>
              <h2 className={SECTION_TITLE_CLASSES}>Words to review</h2>
              <ul className="mt-4 space-y-2">
                {data.weakWords.map((word) => (
                  <li
                    key={word.word_id}
                    className="flex items-center gap-3 rounded-xl bg-stone-100 px-4 py-3 dark:bg-stone-800"
                  >
                    <span
                      className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[word.article]}`}
                    >
                      {word.article}
                    </span>
                    <span lang="de" className="flex-1 text-lg font-medium">
                      {word.german}
                    </span>
                    <span className="text-sm tabular-nums text-stone-500 dark:text-stone-400">
                      {word.correct}/{word.attempts}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={onPracticeWeak}
                className="mt-4 w-full rounded-xl bg-accent py-3 font-semibold text-accent-fg active:scale-[0.98]"
              >
                Practise weak words
              </button>
            </section>
          )}

          <RoundHistory history={data.rounds} />
        </>
      )}

      <section className={CARD_CLASSES}>
        <h2 className={SECTION_TITLE_CLASSES}>Practice settings</h2>

        <p className="mt-4 text-sm font-medium">Words per round</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {ROUND_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onSettingsChange({ ...settings, size })}
              aria-pressed={settings.size === size}
              className={`rounded-xl py-2.5 font-semibold ${
                settings.size === size
                  ? "bg-accent text-accent-fg"
                  : "bg-stone-100 dark:bg-stone-800"
              }`}
            >
              {size}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm font-medium">Levels</p>
        <div className="mt-2 grid grid-cols-6 gap-2">
          {LEVELS.map((level) => {
            const selected = settings.levels.includes(level);

            return (
              <button
                key={level}
                type="button"
                onClick={() => toggleLevel(level)}
                aria-pressed={selected}
                className={`rounded-xl py-2.5 text-sm font-semibold ${
                  selected ? "bg-accent text-accent-fg" : "bg-stone-100 dark:bg-stone-800"
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
          No level selected means all levels. Changing a setting starts a new round.
        </p>
      </section>

      <AppearanceSettings
        preferences={preferences}
        onChange={onPreferencesChange}
        unlockable={data ? data.cosmetics.items.filter((item) => item.type === "accent") : []}
      />

      <RecoveryCodeSettings />

      <AccountSettings onLogout={onLogout} />

      <details className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <summary className="cursor-pointer font-semibold">Privacy</summary>
        <div className="mt-4">
          <PrivacyPolicy />
        </div>
      </details>

      <button
        type="button"
        onClick={onLogout}
        className="w-full rounded-2xl border border-stone-300 py-3.5 font-semibold text-stone-700 active:scale-[0.98] dark:border-stone-700 dark:text-stone-300"
      >
        Log out
      </button>
    </main>
  );
}

function ActivityChart({
  activity,
  mode,
}: {
  activity: ActivityDay[];
  mode: ChartMode;
}) {
  const byDate = new Map(activity.map((day) => [day.date, day]));
  const days = lastDays(ACTIVITY_DAYS).map((date) => {
    const found = byDate.get(date);

    return {
      date,
      attempts: found?.attempts ?? 0,
      correct: found?.correct ?? 0,
      avgMs: found?.avg_ms ?? null,
    };
  });

  const isSpeed = mode === "speed";
  const valueOf = (day: (typeof days)[number]) =>
    isSpeed ? (day.avgMs ?? 0) : day.attempts;
  const highest = Math.max(1, ...days.map(valueOf));

  return (
    <div className="mt-4">
      <div className="flex h-24 items-end gap-1">
        {days.map((day) => {
          const value = valueOf(day);

          return (
            <div
              key={day.date}
              className="flex h-full flex-1 items-end"
              title={`${day.date}: ${day.attempts} answers, ${day.correct} correct, avg ${formatSeconds(day.avgMs)}`}
            >
              <div
                className={`w-full rounded-t ${
                  value > 0 ? "bg-accent" : "bg-stone-200 dark:bg-stone-800"
                }`}
                style={{
                  height: value > 0 ? `${(value / highest) * 100}%` : "4px",
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-1">
        {days.map((day) => (
          <span
            key={day.date}
            className="flex-1 text-center text-[10px] text-stone-500 dark:text-stone-400"
          >
            {new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en", {
              weekday: "narrow",
              timeZone: "UTC",
            })}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
        {isSpeed
          ? "Average seconds per answer. Shorter bars mean faster answers."
          : "Number of answers given per day."}
      </p>
    </div>
  );
}