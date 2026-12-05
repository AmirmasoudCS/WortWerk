import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, ARTICLES, getQuestions, submitAnswer } from "../api";
import type { AnswerResult, Article, Question, User } from "../api";
import { formatClock, formatSeconds } from "../format";
import type { RoundSettings } from "../settings";
import { ARTICLE_STYLES } from "../theme";

const AUTO_ADVANCE_MS = 900;
const CLOCK_TICK_MS = 250;

type Phase =
  | "loading"
  | "ready"
  | "asking"
  | "checking"
  | "feedback"
  | "done"
  | "empty"
  | "error";

type MissedWord = {
  german: string;
  article: Article;
};

type RoundResult = {
  correct: number;
  total: number;
  timeMs: number;
};

type Props = {
  user: User;
  settings: RoundSettings;
  active: boolean;
  onUnauthorized: () => void;
};

export default function QuizScreen({
  user,
  settings,
  active,
  onUnauthorized,
}: Props) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [chosen, setChosen] = useState<Article | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [missed, setMissed] = useState<MissedWord[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [lastRound, setLastRound] = useState<RoundResult | null>(null);
  const [visible, setVisible] = useState(!document.hidden);

  const questionShownAt = useRef(0);

  const inRound =
    phase === "asking" || phase === "checking" || phase === "feedback";

  // The clock and the answer timer stop while the tab or the app is hidden.
  const running = inRound && active && visible;

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized();
        return;
      }

      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      setPhase("error");
    },
    [onUnauthorized],
  );

  const loadRound = useCallback(async () => {
    setPhase("loading");
    setIndex(0);
    setChosen(null);
    setResult(null);
    setCorrectCount(0);
    setMissed([]);
    setElapsedMs(0);
    setResponseTimes([]);

    try {
      const loaded = await getQuestions(settings.size, settings.levels);

      if (loaded.length === 0) {
        setPhase("empty");
        return;
      }

      setQuestions(loaded);
      setPhase("ready");
    } catch (error) {
      handleError(error);
    }
  }, [handleError, settings]);

  // A new round is prepared on first load and whenever the settings change.
  useEffect(() => {
    void loadRound();
  }, [loadRound]);

  useEffect(() => {
    function handleVisibility() {
      setVisible(!document.hidden);
    }

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Don't count time spent away from the question as thinking time.
  useEffect(() => {
    if (active && visible) {
      questionShownAt.current = performance.now();
    }
  }, [active, visible]);

  // Round clock.
  useEffect(() => {
    if (!running) {
      return;
    }

    let last = performance.now();

    const timer = setInterval(() => {
      const now = performance.now();
      const delta = now - last;

      last = now;
      setElapsedMs((value) => value + delta);
    }, CLOCK_TICK_MS);

    return () => clearInterval(timer);
  }, [running]);

  // Remember the finished round for the start screen.
  useEffect(() => {
    if (phase === "done") {
      setLastRound({
        correct: correctCount,
        total: questions.length,
        timeMs: elapsedMs,
      });
    }
  }, [phase, correctCount, questions.length, elapsedMs]);

  function startRound() {
    setElapsedMs(0);
    questionShownAt.current = performance.now();
    setPhase("asking");
  }

  const next = useCallback(() => {
    if (index + 1 >= questions.length) {
      setPhase("done");
      return;
    }

    setIndex(index + 1);
    setChosen(null);
    setResult(null);
    questionShownAt.current = performance.now();
    setPhase("asking");
  }, [index, questions.length]);

  // Correct answers move on by themselves; wrong ones wait for a tap.
  useEffect(() => {
    if (phase !== "feedback" || !result?.is_correct) {
      return;
    }

    const timer = setTimeout(next, AUTO_ADVANCE_MS);

    return () => clearTimeout(timer);
  }, [phase, result, next]);

  async function choose(article: Article) {
    if (phase !== "asking") {
      return;
    }

    const question = questions[index];
    const responseMs = Math.round(performance.now() - questionShownAt.current);

    setChosen(article);
    setPhase("checking");

    try {
      const answer = await submitAnswer(question.word_id, article, responseMs);

      setResult(answer);
      setResponseTimes((list) => [...list, responseMs]);

      if (answer.is_correct) {
        setCorrectCount((count) => count + 1);
      } else {
        setMissed((list) => [
          ...list,
          { german: answer.german, article: answer.correct_article },
        ]);
      }

      setPhase("feedback");
    } catch (error) {
      handleError(error);
    }
  }

  const total = questions.length;
  const answered = index + (phase === "feedback" ? 1 : 0);
  const progressPercent = total > 0 ? (answered / total) * 100 : 0;
  const question = questions[index];
  const showContinue = phase === "feedback" && result !== null && !result.is_correct;
  const levelLabel = settings.levels.length > 0 ? settings.levels.join(", ") : "All levels";
  const averageMs =
    responseTimes.length > 0
      ? responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length
      : null;

  function buttonClasses(article: Article): string {
    const base =
      "h-24 rounded-2xl text-3xl font-bold shadow-sm transition active:scale-95 disabled:active:scale-100 ";

    if (phase === "feedback" && result) {
      if (article === result.correct_article) {
        return base + ARTICLE_STYLES[article] + " ring-4 ring-offset-2 ring-stone-900/30 dark:ring-white/50 dark:ring-offset-stone-950";
      }

      return base + ARTICLE_STYLES[article] + " opacity-25";
    }

    return base + ARTICLE_STYLES[article];
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pt-4 pb-5">
      <header className="flex items-center justify-between text-sm text-stone-500 dark:text-stone-400">
        <span>Hallo, {user.display_name}</span>
        {inRound ? (
          <span
            className="font-semibold tabular-nums text-stone-900 dark:text-stone-50"
            aria-label="Round time"
          >
            {formatClock(elapsedMs)}
          </span>
        ) : (
          <span>{levelLabel}</span>
        )}
      </header>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
      >
        <div
          className="h-full rounded-full bg-der transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {phase === "loading" && (
        <main className="flex flex-1 items-center justify-center text-stone-500 dark:text-stone-400">
          Loading words…
        </main>
      )}

      {phase === "empty" && (
        <main className="flex flex-1 flex-col items-center justify-center text-center text-stone-500 dark:text-stone-400">
          <p className="text-lg">No words found for these settings.</p>
          <p className="mt-2 text-sm">
            Check your levels in Profile, or add words with the WortWerk CLI.
          </p>
        </main>
      )}

      {phase === "error" && (
        <main className="flex flex-1 flex-col items-center justify-center text-center">
          <p role="alert" className="text-die dark:text-rose-400">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadRound()}
            className="mt-6 rounded-xl bg-stone-200 px-6 py-3 font-semibold dark:bg-stone-800"
          >
            Try again
          </button>
        </main>
      )}

      {phase === "ready" && (
        <>
          <main className="flex flex-1 flex-col items-center justify-center text-center">
            <h2 className="text-5xl font-bold">Ready?</h2>
            <p className="mt-4 text-lg text-stone-500 dark:text-stone-400">
              {total} words · {levelLabel}
            </p>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              The clock starts when you tap Start.
            </p>

            {lastRound && (
              <p className="mt-8 rounded-xl bg-stone-100 px-4 py-2 text-sm dark:bg-stone-900">
                Last round: <strong>{lastRound.correct}/{lastRound.total}</strong> in{" "}
                <strong>{formatClock(lastRound.timeMs)}</strong>
              </p>
            )}
          </main>

          <button
            type="button"
            onClick={startRound}
            className="h-24 rounded-2xl bg-der text-3xl font-bold text-white shadow-sm active:scale-95"
          >
            Start
          </button>
        </>
      )}

      {phase === "done" && (
        <main className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-sm uppercase tracking-widest text-stone-500 dark:text-stone-400">
            Round complete
          </p>
          <p className="mt-3 text-7xl font-bold">
            {correctCount}
            <span className="text-stone-400">/{total}</span>
          </p>
          <p className="mt-2 text-stone-500 dark:text-stone-400">
            {Math.round((correctCount / total) * 100)}% correct
          </p>

          <div className="mt-6 grid w-full grid-cols-2 gap-3">
            <div className="rounded-2xl bg-stone-100 p-4 dark:bg-stone-900">
              <p className="text-2xl font-bold tabular-nums">{formatClock(elapsedMs)}</p>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Total time</p>
            </div>
            <div className="rounded-2xl bg-stone-100 p-4 dark:bg-stone-900">
              <p className="text-2xl font-bold tabular-nums">{formatSeconds(averageMs)}</p>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Per word</p>
            </div>
          </div>

          {missed.length > 0 && (
            <ul className="mt-6 w-full space-y-2 text-left">
              {missed.map((word) => (
                <li
                  key={word.german}
                  className="flex items-center gap-3 rounded-xl bg-stone-100 px-4 py-3 dark:bg-stone-900"
                >
                  <span
                    className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[word.article]}`}
                  >
                    {word.article}
                  </span>
                  <span lang="de" className="text-lg font-medium">
                    {word.german}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={() => void loadRound()}
            className="mt-8 w-full rounded-2xl bg-der py-4 text-xl font-semibold text-white active:scale-[0.98]"
          >
            Practise again
          </button>
        </main>
      )}

      {inRound && question && (
        <>
          <main className="flex flex-1 flex-col items-center justify-center py-6 text-center">
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {index + 1} / {total}
              {question.level ? ` · ${question.level}` : ""}
            </p>

            <h2
              lang="de"
              className="mt-4 max-w-full text-5xl font-bold hyphens-auto break-words"
            >
              {question.german}
            </h2>

            <div
              className="mt-8 flex min-h-16 items-center justify-center"
              aria-live="polite"
            >
              {phase === "feedback" && result && (
                <p className="flex items-center gap-2 text-xl font-semibold">
                  <span>{result.is_correct ? "Richtig!" : "Not quite:"}</span>
                  <span
                    className={`rounded-lg px-2.5 py-0.5 ${ARTICLE_STYLES[result.correct_article]}`}
                  >
                    {result.correct_article}
                  </span>
                  <span lang="de">{result.german}</span>
                </p>
              )}
            </div>
          </main>

          {showContinue ? (
            <button
              type="button"
              onClick={next}
              className="h-24 rounded-2xl bg-stone-900 text-2xl font-bold text-white active:scale-95 dark:bg-stone-100 dark:text-stone-900"
            >
              Continue
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {ARTICLES.map((article) => (
                <button
                  key={article}
                  type="button"
                  disabled={phase !== "asking"}
                  onClick={() => void choose(article)}
                  className={buttonClasses(article)}
                  aria-pressed={chosen === article}
                >
                  {article}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}