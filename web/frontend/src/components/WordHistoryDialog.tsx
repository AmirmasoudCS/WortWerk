import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from "react";

import { ApiError, getWordHistory } from "../api";
import type { WordHistory, WordListItem } from "../api";
import { formatSeconds, formatStability } from "../format";
import { ARTICLE_STYLES } from "../theme";
import { describeHistoryLimit, formatDateTime } from "../wordHistory";
import { STATUS_DOTS, STATUS_LABELS, formatDue } from "../words";

type Phase = "loading" | "ready" | "error";

type Props = {
  word: WordListItem;
  onClose: () => void;
  onUnauthorized: () => void;
};

type FactProps = {
  label: string;
  value: string;
  detail?: string;
};

function Fact({ label, value, detail }: FactProps) {
  return (
    <div className="rounded-xl bg-stone-100 p-3 dark:bg-stone-800">
      <dt className="text-xs font-semibold text-stone-500 dark:text-stone-400">{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
      {detail && <dd className="text-xs text-stone-500 dark:text-stone-400">{detail}</dd>}
    </div>
  );
}

/** Bottom sheet on phones, centred window on larger screens. */
export default function WordHistoryDialog({ word, onClose, onUnauthorized }: Props) {
  const [history, setHistory] = useState<WordHistory | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");

  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    setError("");

    try {
      setHistory(await getWordHistory(word.word_id));
      setPhase("ready");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setPhase("error");
    }
  }, [word.word_id, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleBackdropClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  // Keep Tab inside the window while it is open.
  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") {
      return;
    }

    const focusable = panelRef.current?.querySelectorAll<HTMLElement>("button");

    if (!focusable || focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const limitNote = history ? describeHistoryLimit(history) : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 md:items-center md:p-6"
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="word-history-title"
        onKeyDown={handleKeyDown}
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl md:max-w-lg md:rounded-2xl md:pb-5 dark:bg-stone-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[word.article]}`}
              >
                {word.article}
              </span>
              <h2 id="word-history-title" lang="de" className="truncate text-2xl font-bold">
                {word.german}
              </h2>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-500 dark:text-stone-400">
              {word.level && <span>{word.level} ·</span>}
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${STATUS_DOTS[word.status]}`}
              />
              {STATUS_LABELS[word.status]}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl text-stone-500 active:bg-stone-100 dark:text-stone-400 dark:active:bg-stone-800"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {phase === "loading" && (
          <p className="mt-6 text-center text-stone-500 dark:text-stone-400">Loading history…</p>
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

        {phase === "ready" && history && history.attempts === 0 && (
          <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
            You have not answered this word yet.
          </p>
        )}

        {phase === "ready" && history && history.attempts > 0 && (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-3">
              <Fact label="Results" value={`${history.correct}/${history.attempts} correct`} />
              <Fact label="Average answer time" value={formatSeconds(history.avg_response_ms)} />
              {history.due_in_days !== null && (
                <Fact
                  label="Next review"
                  value={formatDue(history.due_in_days)}
                  detail={
                    history.due_at && history.due_in_days > 0
                      ? formatDateTime(history.due_at)
                      : undefined
                  }
                />
              )}
              {history.box !== null && (
                <Fact
                  label="Review stage"
                  value={`${history.box} of ${history.max_box}`}
                  detail="Higher stages mean longer breaks."
                />
              )}
              {history.stability_days !== null && (
                <Fact
                  label="Memory strength"
                  value={formatStability(history.stability_days)}
                  detail="Time until the chance of remembering drops to 90%."
                />
              )}
              {history.recall_now !== null && (
                <Fact
                  label="Chance you remember it"
                  value={`${Math.round(history.recall_now * 100)}%`}
                  detail="Predicted for right now."
                />
              )}
              {history.difficulty !== null && (
                <Fact
                  label="Difficulty"
                  value={`${history.difficulty} of 10`}
                  detail="Higher means harder for you."
                />
              )}
            </dl>

            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Answers
            </h3>
            <ul aria-label="Answers" className="mt-2 space-y-2">
              {history.answers.map((answer, index) => (
                <li
                  key={`${answer.answered_at}-${index}`}
                  className="flex items-center gap-3 rounded-xl border border-stone-200 px-3 py-2 dark:border-stone-800"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <span>{answer.is_correct ? "Correct" : "Wrong, you picked"}</span>
                      <span
                        className={`rounded px-1.5 text-xs font-bold ${ARTICLE_STYLES[answer.chosen_article]}`}
                      >
                        {answer.chosen_article}
                      </span>
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {formatDateTime(answer.answered_at)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">
                    {formatSeconds(answer.response_ms)}
                  </span>
                </li>
              ))}
            </ul>

            {limitNote && (
              <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">{limitNote}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}