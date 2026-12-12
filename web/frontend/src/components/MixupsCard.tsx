import type { Mixups } from "../api";
import {
  barWidth,
  describeMixup,
  describeTimes,
  describeTopMixup,
  formatRate,
} from "../mixups";
import { ARTICLE_STYLES } from "../theme";

type Props = {
  mixups: Mixups;
};

const CARD_CLASSES =
  "rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900";

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

export default function MixupsCard({ mixups }: Props) {
  const topMixup = describeTopMixup(mixups);

  return (
    <section className={CARD_CLASSES}>
      <h2 className={SECTION_TITLE_CLASSES}>Mix-ups</h2>

      {topMixup === null ? (
        <p className="mt-4 text-stone-600 dark:text-stone-300">
          No mix-ups so far: every answer was correct.
        </p>
      ) : (
        <>
          <p className="mt-4 font-medium">{topMixup}</p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Correct article, then the wrong article you picked instead.
          </p>

          <ul aria-label="Most common mix-ups" className="mt-4 space-y-4">
            {mixups.pairs.map((pair) => (
              <li key={`${pair.correct}-${pair.chosen}`} aria-label={describeMixup(pair)}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2" aria-hidden="true">
                    <span
                      className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[pair.correct]}`}
                    >
                      {pair.correct}
                    </span>
                    <span className="text-stone-400">→</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[pair.chosen]}`}
                    >
                      {pair.chosen}
                    </span>
                  </div>
                  <span className="text-sm font-semibold">{describeTimes(pair.count)}</span>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
                >
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${barWidth(pair, mixups.pairs)}%` }}
                  />
                </div>

                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {formatRate(pair.rate)} of the answers for {pair.correct} words
                </p>

                {pair.examples.length > 0 && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    e.g. <span lang="de">{pair.examples.join(", ")}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>

          <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">
            {mixups.total_wrong} of your {mixups.total_answers} answers were wrong.
          </p>
        </>
      )}
    </section>
  );
}