import type { RoundHistoryData, RoundRecord } from "../api";
import { formatClock } from "../format";

type Props = {
  history: RoundHistoryData;
};

const SECTION_TITLE_CLASSES =
  "text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400";

function formatDate(createdAt: string): string {
  const date = new Date(createdAt.replace(" ", "T") + "Z");

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("en", { month: "short", day: "numeric" });
}

function RoundRow({ round }: { round: RoundRecord }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-stone-100 px-4 py-2.5 text-sm dark:bg-stone-800">
      <span className="w-14 text-stone-500 dark:text-stone-400">
        {formatDate(round.created_at)}
      </span>
      <span className="font-semibold tabular-nums">
        {round.correct}/{round.total}
      </span>
      <span className="tabular-nums text-stone-500 dark:text-stone-400">
        {formatClock(round.duration_ms)}
      </span>
      {round.mode === "weak" && (
        <span className="ml-auto rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent-text">
          Weak words
        </span>
      )}
    </li>
  );
}

export default function RoundHistory({ history }: Props) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
      <h2 className={SECTION_TITLE_CLASSES}>Rounds</h2>

      {history.rounds_played === 0 ? (
        <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
          Finish a round and your scores and times will appear here.
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm font-medium">Best per round size</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {history.best.map((round) => (
              <div
                key={round.total}
                className="rounded-xl bg-stone-100 px-4 py-3 dark:bg-stone-800"
              >
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {round.total} words
                </p>
                <p className="text-xl font-bold tabular-nums">
                  {round.correct}/{round.total}
                </p>
                <p className="text-sm tabular-nums text-stone-500 dark:text-stone-400">
                  {formatClock(round.duration_ms)}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-5 text-sm font-medium">Recent rounds</p>
          <ul className="mt-2 space-y-2">
            {history.recent.map((round, index) => (
              <RoundRow key={`${round.created_at}-${index}`} round={round} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}