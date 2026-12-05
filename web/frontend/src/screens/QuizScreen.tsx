import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, ARTICLES, getQuestions, submitAnswer } from "../api";
import type { AnswerResult, Article, Question, User } from "../api";

const QUESTIONS_PER_ROUND = 10;
const AUTO_ADVANCE_MS = 900;

type Phase =
  | "loading"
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

const ARTICLE_STYLES: Record<Article, string> = {
  der: "bg-der text-white",
  die: "bg-die text-white",
  das: "bg-das text-white",
};

type Props = {
  user: User;
  onLogout: () => void;
};

export default function QuizScreen({ user, onLogout }: Props) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [chosen, setChosen] = useState<Article | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [missed, setMissed] = useState<MissedWord[]>([]);
  const [errorMessage, setErrorMessage] = useState("");

  const questionShownAt = useRef(0);

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        onLogout();
        return;
      }

      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      setPhase("error");
    },
    [onLogout],
  );

  const loadRound = useCallback(async () => {
    setPhase("loading");
    setIndex(0);
    setChosen(null);
    setResult(null);
    setCorrectCount(0);
    setMissed([]);

    try {
      const loaded = await getQuestions(QUESTIONS_PER_ROUND);

      if (loaded.length === 0) {
        setPhase("empty");
        return;
      }

      setQuestions(loaded);
      questionShownAt.current = performance.now();
      setPhase("asking");
    } catch (error) {
      handleError(error);
    }
  }, [handleError]);

  useEffect(() => {
    void loadRound();
  }, [loadRound]);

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
    <div className="min-h-dvh bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-50">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-between text-sm text-stone-500 dark:text-stone-400">
          <span>Hallo, {user.display_name}</span>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg px-2 py-1 hover:bg-stone-200 dark:hover:bg-stone-800"
          >
            Log out
          </button>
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
            <p className="text-lg">There are no words to practise yet.</p>
            <p className="mt-2 text-sm">Add some with the WortWerk CLI first.</p>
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

            {missed.length > 0 && (
              <ul className="mt-8 w-full space-y-2 text-left">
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

        {(phase === "asking" || phase === "checking" || phase === "feedback") &&
          question && (
            <>
              <main className="flex flex-1 flex-col items-center justify-center text-center">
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
    </div>
  );
}