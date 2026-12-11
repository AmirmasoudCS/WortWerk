import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, ARTICLES, getArticleRules } from "../api";
import type { Article, ArticleRule } from "../api";
import { ARTICLE_STYLES } from "../theme";
import {
  STRENGTH_NOTES,
  STRENGTH_TITLES,
  filterRules,
  groupByStrength,
  sortRuleWords,
  summarizeRule,
} from "../rules";

type Phase = "loading" | "ready" | "error";

type Props = {
  onUnauthorized: () => void;
};

type RuleCardProps = {
  rule: ArticleRule;
};

function RuleCard({ rule }: RuleCardProps) {
  return (
    <article
      aria-label={rule.title}
      className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">{rule.title}</h3>
        <span
          className={`rounded-md px-2 py-0.5 text-sm font-bold ${ARTICLE_STYLES[rule.article]}`}
        >
          {rule.article}
        </span>
      </div>

      <p className="mt-2 text-stone-700 dark:text-stone-300">{rule.description}</p>

      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
        Example:{" "}
        <span lang="de" className="font-medium text-stone-700 dark:text-stone-200">
          {rule.example}
        </span>
      </p>

      {rule.note && (
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{rule.note}</p>
      )}

      <p className="mt-3 text-sm font-semibold">{summarizeRule(rule)}</p>

      {rule.follows.length > 0 && (
        <ul aria-label="Words that follow the rule" className="mt-2 flex flex-wrap gap-2">
          {sortRuleWords(rule.follows).map((word) => (
            <li
              key={word.german}
              lang="de"
              className="rounded-full bg-stone-100 px-3 py-1 text-sm dark:bg-stone-800"
            >
              {word.german}
            </li>
          ))}
        </ul>
      )}

      {rule.exceptions.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-semibold text-stone-500 dark:text-stone-400">
            Exceptions
          </p>
          <ul aria-label="Exceptions" className="mt-1 flex flex-wrap gap-2">
            {sortRuleWords(rule.exceptions).map((word) => (
              <li
                key={word.german}
                className="flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-sm dark:bg-stone-800"
              >
                <span lang="de">{word.german}</span>
                <span
                  className={`rounded px-1.5 text-xs font-bold ${ARTICLE_STYLES[word.article]}`}
                >
                  {word.article}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export default function RulesScreen({ onUnauthorized }: Props) {
  const [rules, setRules] = useState<ArticleRule[]>([]);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState("");
  const [article, setArticle] = useState<Article | "all">("all");

  const load = useCallback(async () => {
    setPhase("loading");
    setError("");

    try {
      setRules(await getArticleRules());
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

  const groups = useMemo(() => groupByStrength(filterRules(rules, article)), [rules, article]);

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-4 pb-6 md:max-w-2xl md:px-8 md:py-8">
      <h1 className="text-2xl font-bold">Ending rules</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">
        Most nouns follow no rule, but these endings and groups are reliable enough to
        learn. The hints after a wrong answer come from this list.
      </p>

      {phase === "loading" && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">Loading rules…</p>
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

      {phase === "ready" && rules.length === 0 && (
        <p className="mt-6 text-center text-stone-500 dark:text-stone-400">
          There are no rules yet.
        </p>
      )}

      {phase === "ready" && rules.length > 0 && (
        <>
          <div role="group" aria-label="Article" className="mt-4 flex flex-wrap gap-2">
            {(["all", ...ARTICLES] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setArticle(option)}
                aria-pressed={article === option}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold active:scale-95 ${
                  article === option
                    ? "bg-accent text-accent-fg"
                    : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                }`}
              >
                {option === "all" ? "All" : option}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-8">
            {groups.map((group) => (
              <section key={group.strength} aria-labelledby={`strength-${group.strength}`}>
                <h2
                  id={`strength-${group.strength}`}
                  className="text-sm font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400"
                >
                  {STRENGTH_TITLES[group.strength]}
                  <span className="ml-2 font-normal normal-case tracking-normal">
                    {STRENGTH_NOTES[group.strength]}
                  </span>
                </h2>
                <div className="mt-3 space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                  {group.rules.map((rule) => (
                    <RuleCard key={`${rule.kind}-${rule.title}`} rule={rule} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}