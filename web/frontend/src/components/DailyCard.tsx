import { useEffect, useState } from "react";

import { getDaily, updateDaily } from "../api";
import type { Daily } from "../api";

function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export default function DailyCard() {
  const [daily, setDaily] = useState<Daily>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await getDaily();
        // The first visit saves the browser's time zone.
        setDaily(
          data && data.timezone === null
            ? await updateDaily({ timezone: browserZone() })
            : data,
        );
      } catch {
        setFailed(true);
      }
    }
    void load();
  }, []);

  async function handleChange(changes: { timezone?: string; daily_goal?: number }) {
    try {
      setDaily(await updateDaily(changes));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  if (!daily) {
    return failed ? <p role="alert">Could not load your daily goal.</p> : null;
  }

  const done = daily.answered_today >= daily.daily_goal;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
        Today
      </h2>
      <p className="mt-3 text-2xl font-bold">
        {daily.answered_today} / {daily.daily_goal} answers
      </p>
      <progress
        className="h-2 w-full"
        aria-label="Daily goal"
        value={Math.min(daily.answered_today, daily.daily_goal)}
        max={daily.daily_goal}
      />
      {done && <p className="text-accent-text">Daily goal reached. Well done!</p>}
      <p className="mt-2">
        Streak: {daily.streak} {daily.streak === 1 ? "day" : "days"} · Best: {daily.best_streak}
      </p>
      <p className="text-sm text-stone-500 dark:text-stone-400">
        One rest day a week keeps your streak.
      </p>
      <h3 className="mt-3 font-semibold">Daily quests</h3>
      <ul>
        {daily.quests.map((quest) => (
          <li key={quest.id} className="flex justify-between gap-3 text-sm">
            <span className="min-w-0">{quest.name}</span>
            <span className="shrink-0">
              {quest.done ? `Done +${quest.points}` : `${quest.value} / ${quest.target}`}
            </span>
          </li>
        ))}
      </ul>
      <div role="group" aria-label="Daily goal size" className="mt-3 flex gap-2">
        {daily.goals.map((goal) => (
          <button
            key={goal}
            type="button"
            aria-pressed={goal === daily.daily_goal}
            onClick={() => void handleChange({ daily_goal: goal })}
            className="flex-1 rounded-xl border border-stone-200 py-2 aria-pressed:bg-accent aria-pressed:text-accent-fg dark:border-stone-700"
          >
            {goal}
          </button>
        ))}
      </div>
      {daily.timezone !== null && daily.timezone !== browserZone() && (
        <button
          type="button"
          onClick={() => void handleChange({ timezone: browserZone() })}
          className="mt-3 text-sm underline"
        >
          Use this device’s time zone ({browserZone()})
        </button>
      )}
      {failed && <p role="alert">Could not save. Please try again.</p>}
    </section>
  );
}