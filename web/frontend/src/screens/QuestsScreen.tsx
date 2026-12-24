import { useCallback, useEffect, useState } from "react";

import { ApiError, getDaily, updateDaily } from "../api";
import type { Daily } from "../api";
import Countdown from "../components/Countdown";
import DailyProgress from "../components/DailyProgress";
import QuestList from "../components/QuestList";

type Props = {
  onUnauthorized: () => void;
};

export default function QuestsScreen({ onUnauthorized }: Props) {
  const [daily, setDaily] = useState<Daily>();
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      let data = await getDaily();

      if (data.timezone === null) {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        data = await updateDaily({ timezone: zone });
      }

      setDaily(data);
      setError("");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setError("Could not load your quests.");
    }
  }, [onUnauthorized]);

  useEffect(() => {
    async function start() {
      await load();
    }
    void start();
  }, [load]);

  const handleEnd = useCallback(() => void load(), [load]);

  const sections = daily
    ? [
        { title: "Daily quests", quests: daily.quests, seconds: daily.day_seconds_left },
        { title: "Weekly quests", quests: daily.weekly_quests, seconds: daily.week_seconds_left },
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-6 md:max-w-2xl md:px-8 md:pb-8">
      <h1 className="text-2xl font-bold">Quests</h1>
      {error && (
        <p role="alert" className="mt-3">
          {error}
        </p>
      )}
      {!daily && !error && <p className="mt-6 text-center">Loading quests…</p>}
      {daily && (
        <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <DailyProgress answered={daily.answered_today} goal={daily.daily_goal} />
          <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
            Streak: {daily.streak} {daily.streak === 1 ? "day" : "days"} · Best: {daily.best_streak}
          </p>
        </section>
      )}
      {sections.map((section) => (
        <section
          key={section.title}
          className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
        >
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="font-semibold">{section.title}</h2>
            <span className="text-sm text-stone-500 dark:text-stone-400">
              <Countdown seconds={section.seconds} onEnd={handleEnd} />
            </span>
          </div>
          <QuestList label={section.title} quests={section.quests} />
        </section>
      ))}
    </main>
  );
}