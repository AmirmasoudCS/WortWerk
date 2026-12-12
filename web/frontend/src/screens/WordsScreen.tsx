import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError, ARTICLES, getWordList } from "../api";
import type { WordListItem } from "../api";
import WordHistoryDialog from "../components/WordHistoryDialog";
import { ARTICLE_STYLES } from "../theme";
import {
  NO_FILTERS,
  STATUS_DOTS,
  STATUS_LABELS,
  WORD_STATUSES,
  countByStatus,
  describeWord,
  filterWords,
  sortWords,
} from "../words";
import type { WordFilters } from "../words";

type Phase = "loading" | "ready" | "error";

type Props = {
  onUnauthorized: () => void;
};

type ChipProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
};

function Chip({ label, selected, onClick }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-full px-3 py-1.5 text-sm font-semibold active:scale-95 ${
        selected
          ? "bg-accent text-accent-fg"
          : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
      }`}
    >
      {label}
    </button>
  );
}

export default function WordsScreen({ onUnauthorized }: Props) {
  const [words, setWords] = useState<WordListItem[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<WordFilters>(NO_FILTERS);
  const [selected, setSelected] = useState<WordListItem | null>(null);
  const trigger = useRef<HTMLElement | null>(null);

  const load = useCallback(async () => {
    setPhase("loading");
    setError("");

    try {
      setWords(sortWords(await getWordList()));
      setPhase("ready");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized();
        return;
      }

      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setPhase("error");
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const levels = useMemo(
    () =>
      [...new Set(words.map((word) => word.level))]
        .filter((level): level is string => level !== null)
        .sort(),
    [words],
  );

  const visibleWords = useMemo(() => filterWords(words, filters), [words, filters]);

  // The status buttons count the words that match everything except the status.
  const statusCounts = useMemo(
    () => countByStatus(filterWords(words, { ...filters, status: "all" })),
    [words, filters],
  );

  const statusTotal = WORD_STATUSES.reduce((sum, status) => sum + statusCounts[status], 0);

  function handleOpen(word: WordListItem, element: HTMLElement) {
    trigger.current = element;
    setSelected(word);
  }

  // Give the focus back to the word that was tapped.
  const handleClose = useCallback(() => {
    setSelected(null);
    trigger.current?.focus();
  }, []);

  function updateFilters(changes: Partial<WordFilters>) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-6 md:max-w-2xl md:px-8 md:py-8">
      <h1 className="text-2xl font-bold">Words</h1>

      {phase === "loading" && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">Loading words…</p>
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

      {phase === "ready" && words.length === 0 && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
          There are no words yet.
        </p>
      )}

      {phase === "ready" && words.length > 0 && (
        <>
          <input
            type="search"
            value={filters.query}
            onChange={(event) => updateFilters({ query: event.target.value })}
            placeholder="Search words"
            aria-label="Search words"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="mt-4 w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 dark:border-stone-700 dark:bg-stone-900"
          />

          <div className="mt-4 space-y-3">
            <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
              <Chip
                label={`All (${statusTotal})`}
                selected={filters.status === "all"}
                onClick={() => updateFilters({ status: "all" })}
              />
              {WORD_STATUSES.map((status) => (
                <Chip
                  key={status}
                  label={`${STATUS_LABELS[status]} (${statusCounts[status]})`}
                  selected={filters.status === status}
                  onClick={() => updateFilters({ status })}
                />
              ))}
            </div>

            <div role="group" aria-label="Article" className="flex flex-wrap gap-2">
              <Chip
                label="All"
                selected={filters.article === "all"}
                onClick={() => updateFilters({ article: "all" })}
              />
              {ARTICLES.map((article) => (
                <Chip
                  key={article}
                  label={article}
                  selected={filters.article === article}
                  onClick={() => updateFilters({ article })}
                />
              ))}
            </div>

            {levels.length > 1 && (
              <div role="group" aria-label="Level" className="flex flex-wrap gap-2">
                <Chip
                  label="All"
                  selected={filters.level === "all"}
                  onClick={() => updateFilters({ level: "all" })}
                />
                {levels.map((level) => (
                  <Chip
                    key={level}
                    label={level}
                    selected={filters.level === level}
                    onClick={() => updateFilters({ level })}
                  />
                ))}
              </div>
            )}
          </div>

          <p
            aria-live="polite"
            className="mt-4 text-sm text-stone-500 dark:text-stone-400"
          >
            {visibleWords.length} of {words.length} {words.length === 1 ? "word" : "words"}
          </p>

          {visibleWords.length === 0 ? (
            <div className="mt-4 space-y-3 text-center">
              <p className="text-stone-500 dark:text-stone-400">
                No words match your search.
              </p>
              <button
                type="button"
                onClick={() => setFilters(NO_FILTERS)}
                className="rounded-xl bg-stone-100 px-5 py-3 font-semibold dark:bg-stone-800"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {visibleWords.map((word) => (
                <li key={word.word_id}>
                  <button
                    type="button"
                    onClick={(event) => handleOpen(word, event.currentTarget)}
                    aria-haspopup="dialog"
                    className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left active:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:active:bg-stone-800"
                  >
                    <span
                      className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[word.article]}`}
                    >
                      {word.article}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p lang="de" className="truncate text-lg font-medium">
                        {word.german}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {describeWord(word)}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${STATUS_DOTS[word.status]}`}
                      />
                      {STATUS_LABELS[word.status]}
                    </span>
                    <span aria-hidden="true" className="text-stone-400">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {selected && (
        <WordHistoryDialog
          word={selected}
          onClose={handleClose}
          onUnauthorized={onUnauthorized}
        />
      )}
    </main>
  );
}