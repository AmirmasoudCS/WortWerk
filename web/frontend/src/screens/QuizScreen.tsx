import { useCallback, useEffect, useRef, useState } from "react";

import {
  ApiError,
  ARTICLES,
  getOverview,
  getQuestions,
  saveRound,
  submitAnswer,
} from "../api";
import type {
  AnswerResult,
  Article,
  Award,
  PracticeMode,
  Question,
  ReviewOverview,
  User,
} from "../api";
import { formatClock, formatSeconds } from "../format";
import {
  POINT_SOURCES,
  SOURCE_TITLES,
  collectAchievements,
  describeAward,
  formatPoints,
  sumParts,
  sumPoints,
} from "../gamification";
import type { RoundSettings } from "../settings";
import Icon from "../components/Icon";
import Medal from "../components/Medal";
import { collectCosmetics, describeNewCosmetic } from "../cosmetics";
import { ARTICLE_STYLES } from "../theme";

const AUTO_ADVANCE_MS = 900;
const CLOCK_TICK_MS = 250;
const VIBRATION_PATTERN = [90, 60, 90];

// Keyboard shortcuts: 1, 2 and 3 answer; Enter starts and continues.
const KEY_ARTICLES: Record<string, Article> = {
  "1": "der",
  "2": "die",
  "3": "das",
};

const KEY_HINT_CLASSES =
  "ml-3 hidden rounded-md border border-current/40 px-2 py-0.5 align-middle text-sm font-semibold md:inline-block";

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
  mode: PracticeMode;
  vibrate: boolean;
  active: boolean;
  onModeChange: (mode: PracticeMode) => void;
  onUnauthorized: () => void;
};

/** True while the user is typing into a form field. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("input, textarea, select, [contenteditable='true']") !== null
  );
}

/** True when the key press belongs to a focused button or link. */
function isInteractive(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("button, a, input, textarea, select, [contenteditable='true']") !== null
  );
}

const LINK_BUTTON_CLASSES =
  "mt-6 rounded-lg px-3 py-2 text-sm font-semibold text-accent-text underline-offset-4 hover:underline";

export default function QuizScreen({
  user,
  settings,
  mode,
  vibrate,
  active,
  onModeChange,
  onUnauthorized,
}: Props) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [overview, setOverview] = useState<ReviewOverview | null>(null);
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
  const [awards, setAwards] = useState<Award[]>([]);
  const [roundAward, setRoundAward] = useState<Award | null>(null);
  const [visible, setVisible] = useState(!document.hidden);

  const questionShownAt = useRef(0);
  const roundSaved = useRef(false);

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
    setAwards([]);
    setRoundAward(null);
    roundSaved.current = false;

    try {
      const [loaded, info] = await Promise.all([
        getQuestions(settings.size, settings.levels, mode),
        getOverview(settings.levels),
      ]);

      setOverview(info);

      if (loaded.length === 0) {
        setPhase("empty");
        return;
      }

      setQuestions(loaded);
      setPhase("ready");
    } catch (error) {
      handleError(error);
    }
  }, [handleError, settings, mode]);

  // A new round is prepared on first load and whenever the settings or mode change.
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

  // When a round ends: remember it for the start screen and save it once.
  useEffect(() => {
    if (phase !== "done") {
      return;
    }

    setLastRound({
      correct: correctCount,
      total: questions.length,
      timeMs: elapsedMs,
    });

    if (!roundSaved.current) {
      roundSaved.current = true;
      saveRound(
        mode,
        questions.length,
        correctCount,
        Math.round(elapsedMs),
      )
        .then((saved) => {
          if (saved && saved.award) {
            setRoundAward(saved.award);
          }
        })
        .catch(() => {
          // The round just won't appear in the history.
        });
    }
  }, [phase, correctCount, questions.length, elapsedMs, mode]);

  function startRound() {
    setElapsedMs(0);
    roundSaved.current = false;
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
      setAwards((list) => [...list, answer.award]);

      if (answer.is_correct) {
        setCorrectCount((count) => count + 1);
      } else {
        setMissed((list) => [
          ...list,
          { german: answer.german, article: answer.correct_article },
        ]);

        if (vibrate && typeof navigator.vibrate === "function") {
          navigator.vibrate(VIBRATION_PATTERN);
        }
      }

      setPhase("feedback");
    } catch (error) {
      handleError(error);
    }
  }

  // Re-attached on every render so it always sees the current round state.
  useEffect(() => {
    if (!active) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
        return;
      }

      const article = KEY_ARTICLES[event.key];

      if (article && phase === "asking" && !isTyping(event.target)) {
        event.preventDefault();
        void choose(article);
        return;
      }

      // Enter on a focused button or link keeps its normal meaning.
      if (event.key !== "Enter" || isInteractive(event.target)) {
        return;
      }

      if (phase === "ready") {
        event.preventDefault();
        startRound();
      } else if (phase === "feedback") {
        event.preventDefault();
        next();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const total = questions.length;
  const answered = index + (phase === "feedback" ? 1 : 0);
  const progressPercent = total > 0 ? (answered / total) * 100 : 0;
  const question = questions[index];
  const showContinue = phase === "feedback" && result !== null && !result.is_correct;
  const levelLabel = settings.levels.length > 0 ? settings.levels.join(", ") : "All levels";
  const modeLabel = mode === "weak" ? "Weak words" : levelLabel;
  const averageMs =
    responseTimes.length > 0
      ? responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length
      : null;

  const allAwards = roundAward ? [...awards, roundAward] : awards;
  const earnedPoints = sumPoints(allAwards);
  const earnedParts = sumParts(allAwards);
  const leveledUp = allAwards.some((award) => award.leveled_up);
  const newLevel = allAwards.length > 0 ? allAwards[allAwards.length - 1].level : 1;
  const unlockedAchievements = collectAchievements(allAwards);
  const newCosmetics = collectCosmetics(allAwards);

  function buttonClasses(article: Article): string {
    const base =
      "h-24 rounded-2xl text-3xl font-bold shadow-sm transition md:h-28 active:scale-95 disabled:active:scale-100 ";

    if (phase === "feedback" && result) {
      if (article === result.correct_article) {
        return base + ARTICLE_STYLES[article] + " ring-4 ring-stone-900/30 ring-offset-2 ring-offset-page dark:ring-white/50";
      }

      return base + ARTICLE_STYLES[article] + " opacity-25";
    }

    return base + ARTICLE_STYLES[article];
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pt-4 pb-5 md:max-w-xl md:px-8 md:py-8">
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
          <span>{modeLabel}</span>
        )}
      </header>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        role="progressbar"
        aria-label="Round progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
      >
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {phase === "loading" && (
        <div className="flex flex-1 items-center justify-center text-stone-500 dark:text-stone-400">
          Loading words…
        </div>
      )}

      {phase === "empty" && (
        <div className="flex flex-1 flex-col items-center justify-center text-center text-stone-500 dark:text-stone-400">
          {mode === "weak" ? (
            <>
              <p className="text-lg">No weak words right now. Nice work!</p>
              <p className="mt-2 text-sm">
                Words you get wrong will show up here for extra practice.
              </p>
              <button
                type="button"
                onClick={() => onModeChange("regular")}
                className={LINK_BUTTON_CLASSES}
              >
                Back to regular practice
              </button>
            </>
          ) : (
            <>
              <p className="text-lg">No words found for these settings.</p>
              <p className="mt-2 text-sm">
                Check your levels in Profile, or add words with the WortWerk CLI.
              </p>
            </>
          )}
        </div>
      )}

      {phase === "error" && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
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
        </div>
      )}

      {phase === "ready" && (
        <>
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <h2 className="text-5xl font-bold">Ready?</h2>
            <p className="mt-4 text-lg text-stone-500 dark:text-stone-400">
              {total} words · {modeLabel}
            </p>

            {mode === "regular" && overview && (
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                {overview.due} due for review · {overview.new} new
              </p>
            )}

            {mode === "weak" && (
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Words you got wrong and haven't recovered yet.
              </p>
            )}

            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              The clock starts when you tap Start.
            </p>

            {lastRound && (
              <p className="mt-6 rounded-xl bg-stone-100 px-4 py-2 text-sm dark:bg-stone-900">
                Last round: <strong>{lastRound.correct}/{lastRound.total}</strong> in{" "}
                <strong>{formatClock(lastRound.timeMs)}</strong>
              </p>
            )}

            {mode === "regular" && overview !== null && overview.weak > 0 && (
              <button
                type="button"
                onClick={() => onModeChange("weak")}
                className={LINK_BUTTON_CLASSES}
              >
                Practise weak words ({overview.weak})
              </button>
            )}

            {mode === "weak" && (
              <button
                type="button"
                onClick={() => onModeChange("regular")}
                className={LINK_BUTTON_CLASSES}
              >
                Back to regular practice
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={startRound}
            className="h-24 rounded-2xl bg-accent text-3xl font-bold text-accent-fg shadow-sm active:scale-95 md:h-28"
          >
            Start
            <span aria-hidden="true" className={KEY_HINT_CLASSES}>
              Enter
            </span>
          </button>
        </>
      )}

      {phase === "done" && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-sm uppercase tracking-widest text-stone-500 dark:text-stone-400">
            Round complete
          </p>
          <p className="mt-3 text-7xl font-bold">
            {correctCount}
            <span className="text-stone-500 dark:text-stone-400">/{total}</span>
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

          {leveledUp && (
            <p
              role="status"
              className="mt-4 w-full rounded-2xl bg-accent px-4 py-3 text-center font-semibold text-accent-fg"
            >
              ★ Level up! You reached level {newLevel}.
            </p>
          )}

          {unlockedAchievements.length > 0 && (
            <section
              aria-label="Achievements unlocked"
              className="mt-4 w-full rounded-2xl border border-stone-200 p-4 text-left dark:border-stone-800"
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Achievements unlocked
              </h3>
              <ul className="mt-3 space-y-3">
                {unlockedAchievements.map((achievement) => (
                  <li key={achievement.id} className="flex items-center gap-3">
                    <Medal group={achievement.group} tier={achievement.tier} />
                    <div className="min-w-0">
                      <p className="font-bold">{achievement.name}</p>
                      <p className="text-sm text-stone-500 dark:text-stone-400">
                        {achievement.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {newCosmetics.length > 0 && (
            <section
              aria-label="New in your collection"
              className="mt-4 w-full rounded-2xl border border-stone-200 p-4 text-left dark:border-stone-800"
            >
              <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                New in your collection
              </h3>
              <ul className="mt-3 space-y-2">
                {newCosmetics.map((cosmetic) => (
                  <li key={cosmetic.id} className="flex items-center gap-2">
                    <Icon name="sparkles" className="h-4 w-4 shrink-0 text-accent-text" />
                    <span>{describeNewCosmetic(cosmetic)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {earnedPoints > 0 && (
            <section
              aria-label="Points earned"
              className="mt-4 w-full rounded-2xl bg-accent/10 p-4 text-left"
            >
              <div className="flex items-baseline justify-between">
                <p className="text-3xl font-bold tabular-nums text-accent-text">
                  +{formatPoints(earnedPoints)}
                </p>
                <p className="text-sm text-stone-500 dark:text-stone-400">points earned</p>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {POINT_SOURCES.filter((source) => (earnedParts[source] ?? 0) > 0).map((source) => (
                  <li key={source} className="flex justify-between">
                    <span>{SOURCE_TITLES[source]}</span>
                    <span className="font-semibold tabular-nums">
                      +{formatPoints(earnedParts[source] ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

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
            className="mt-8 w-full rounded-2xl bg-accent py-4 text-xl font-semibold text-accent-fg active:scale-[0.98]"
          >
            Practise again
          </button>

          {mode === "weak" && (
            <button
              type="button"
              onClick={() => onModeChange("regular")}
              className={LINK_BUTTON_CLASSES}
            >
              Back to regular practice
            </button>
          )}
        </div>
      )}

      {inRound && question && (
        <>
          <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {index + 1} / {total}
              {question.level ? ` · ${question.level}` : ""}
            </p>

            <h2
              lang="de"
              className="mt-4 max-w-full text-5xl font-bold hyphens-auto break-words md:text-6xl"
            >
              {question.german}
            </h2>

            <div
              className="mt-8 flex min-h-16 flex-col items-center justify-center"
              aria-live="polite"
            >
              {phase === "feedback" && result && (
                <>
                  <p className="flex items-center gap-2 text-xl font-semibold">
                    <span>{result.is_correct ? "Richtig!" : "Not quite:"}</span>
                    <span
                      className={`rounded-lg px-2.5 py-0.5 ${ARTICLE_STYLES[result.correct_article]}`}
                    >
                      {result.correct_article}
                    </span>
                    <span lang="de">{result.german}</span>
                  </p>

                  {result.award.points_earned > 0 && (
                    <p className="mt-3 flex items-center gap-2 text-sm">
                      <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-bold tabular-nums text-accent-text">
                        +{result.award.points_earned}
                      </span>
                      <span className="text-stone-500 dark:text-stone-400">
                        {describeAward(result.award)}
                      </span>
                    </p>
                  )}

                  {result.award.leveled_up && (
                    <p className="mt-2 text-sm font-semibold text-accent-text">
                      ★ Level up! You reached level {result.award.level}.
                    </p>
                  )}

                  {result.award.achievements.map((achievement) => (
                    <p
                      key={achievement.id}
                      className="mt-2 flex items-center gap-2 text-sm font-semibold"
                    >
                      <Medal group={achievement.group} tier={achievement.tier} size="xs" />
                      <span>Achievement unlocked: {achievement.name}</span>
                    </p>
                  ))}

                  {result.award.cosmetics.map((cosmetic) => (
                    <p
                      key={cosmetic.id}
                      className="mt-2 flex items-center gap-2 text-sm font-semibold"
                    >
                      <Icon name="sparkles" className="h-4 w-4 shrink-0 text-accent-text" />
                      <span>{describeNewCosmetic(cosmetic)}</span>
                    </p>
                  ))}

                  {result.hint && (
                    <p
                      className={`mt-4 max-w-xs rounded-xl px-4 py-3 text-left text-sm ${
                        result.hint.is_exception
                          ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                          : "bg-accent/10"
                      }`}
                    >
                      <strong>Tip: </strong>
                      {result.hint.text}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {showContinue ? (
            <button
              type="button"
              onClick={next}
              className="h-24 rounded-2xl bg-stone-900 text-2xl font-bold text-white active:scale-95 md:h-28 dark:bg-stone-100 dark:text-stone-900"
            >
              Continue
              <span aria-hidden="true" className={KEY_HINT_CLASSES}>
                Enter
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {ARTICLES.map((article, position) => (
                <button
                  key={article}
                  type="button"
                  disabled={phase !== "asking"}
                  onClick={() => void choose(article)}
                  className={buttonClasses(article)}
                  aria-pressed={chosen === article}
                >
                  {article}
                  <span aria-hidden="true" className={KEY_HINT_CLASSES}>
                    {position + 1}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}