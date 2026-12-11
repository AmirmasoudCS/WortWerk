import type { Article, ArticleRule, RuleStrength, RuleWord } from "./api";
import { compareGerman } from "./words";

export const STRENGTHS: RuleStrength[] = ["always", "nearly always", "mostly"];

export const STRENGTH_TITLES: Record<RuleStrength, string> = {
  always: "Always",
  "nearly always": "Nearly always",
  mostly: "Mostly",
};

export const STRENGTH_NOTES: Record<RuleStrength, string> = {
  always: "Safe to rely on.",
  "nearly always": "Very reliable, with rare exceptions.",
  mostly: "Useful, but expect exceptions.",
};

export function filterRules(
  rules: ArticleRule[],
  article: Article | "all",
): ArticleRule[] {
  if (article === "all") {
    return rules;
  }

  return rules.filter((rule) => rule.article === article);
}

/** Groups the rules by strength, strongest first. Empty groups are left out. */
export function groupByStrength(
  rules: ArticleRule[],
): { strength: RuleStrength; rules: ArticleRule[] }[] {
  return STRENGTHS.map((strength) => ({
    strength,
    rules: rules.filter((rule) => rule.strength === strength),
  })).filter((group) => group.rules.length > 0);
}

export function sortRuleWords(words: RuleWord[]): RuleWord[] {
  return [...words].sort((a, b) => compareGerman(a.german, b.german));
}

/** One line about how the user's vocabulary fits a rule. */
export function summarizeRule(rule: ArticleRule): string {
  const follows = rule.follows.length;
  const exceptions = rule.exceptions.length;

  if (follows === 0 && exceptions === 0) {
    return "No words with this rule in your vocabulary yet.";
  }

  const followText = follows === 1 ? "1 word follows it" : `${follows} words follow it`;

  if (exceptions === 0) {
    return followText;
  }

  const exceptionText = exceptions === 1 ? "1 exception" : `${exceptions} exceptions`;

  return `${followText} · ${exceptionText}`;
}