import type { Forecast } from "../api";
import { describeWords, forecastBars, sumNextDays } from "../forecast";

type Props = {
  forecast: Forecast;
};

const CARD_CLASSES =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-stone-100 px-3 py-2 text-center dark:bg-stone-800">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs font-semibold text-stone-500 dark:text-stone-400">{label}</p>
    </div>
  );
}

export default function ForecastCard({ forecast }: Props) {
  const bars = forecastBars(forecast);
  const tallest = Math.max(1, ...bars.map((bar) => bar.count));

  return (
    <section className={CARD_CLASSES}>
      <h2 className={SECTION_TITLE_CLASSES}>Review forecast</h2>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Tile label="Due now" value={forecast.due_now} />
        <Tile label="Next 24 hours" value={forecast.days[0] ?? 0} />
        <Tile label="Next 7 days" value={sumNextDays(forecast)} />
      </div>

      <ul aria-label="Reviews coming up" className="mt-4 flex gap-2">
        {bars.map((bar, index) => (
          <li
            key={bar.label}
            aria-label={`${bar.description}: ${describeWords(bar.count)}`}
            className="flex flex-1 flex-col items-center gap-1"
          >
            <span className="text-xs tabular-nums text-stone-500 dark:text-stone-400">
              {bar.count}
            </span>
            <div className="flex h-24 w-full items-end">
              <div
                className={`w-full rounded-t-md ${index === 0 ? "bg-accent" : "bg-accent/50"}`}
                style={{
                  height: `${(bar.count / tallest) * 100}%`,
                  minHeight: bar.count > 0 ? "4px" : "2px",
                }}
              />
            </div>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              {bar.label}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
        Each bar after Now is a 24-hour step from this moment.
      </p>

      <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
        {describeWords(forecast.later)} due after that ·{" "}
        {forecast.new_words} new {forecast.new_words === 1 ? "word" : "words"} not
        started yet
      </p>
    </section>
  );
}