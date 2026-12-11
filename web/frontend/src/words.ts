import type { Article, WordListItem, WordStatus } from "./api";

export const WORD_STATUSES: WordStatus[] = ["new", "learning", "weak", "mastered"];

export const STATUS_LABELS: Record<WordStatus, string> = {
  new: "New",
  learning: "Learning",
  weak: "Weak",
  mastered: "Mastered",
};

// Small dots next to the status text. The text always says the status too.
export const STATUS_DOTS: Record<WordStatus, string> = {
  new: "bg-stone-400",
  learning: "bg-amber-400",
  weak: "bg-orange-600",
  mastered: "bg-emerald-500",
};

export type WordFilters = {
  query: string;
  status: WordStatus | "all";
  article: Article | "all";
  level: string;
};

export const NO_FILTERS: WordFilters = {
  query: "",
  status: "all",
  article: "all",
  level: "all",
};

const COLLATOR = new Intl.Collator("de");

/** Lower case, without accents: "Mädchen" and "madchen" look the same. */
function stripAccents(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Lower case, umlauts written out: "Mädchen" and "maedchen" look the same. */
function spellOutUmlauts(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

/** True if the word contains the search text, ignoring case and umlaut spelling. */
export function matchesSearch(german: string, query: string): boolean {
  const search = query.trim();

  if (search === "") {
    return true;
  }

  return (
    stripAccents(german).includes(stripAccents(search)) ||
    spellOutUmlauts(german).includes(spellOutUmlauts(search))
  );
}

export function filterWords(
  words: WordListItem[],
  filters: WordFilters,
): WordListItem[] {
  return words.filter(
    (word) =>
      matchesSearch(word.german, filters.query) &&
      (filters.status === "all" || word.status === filters.status) &&
      (filters.article === "all" || word.article === filters.article) &&
      (filters.level === "all" || word.level === filters.level),
  );
}

export function countByStatus(words: WordListItem[]): Record<WordStatus, number> {
  const counts: Record<WordStatus, number> = {
    new: 0,
    learning: 0,
    weak: 0,
    mastered: 0,
  };

  for (const word of words) {
    counts[word.status] += 1;
  }

  return counts;
}

/** Compares two German words alphabetically (umlauts sort next to their letter). */
export function compareGerman(a: string, b: string): number {
  return COLLATOR.compare(a, b);
}

/** Alphabetical, the German way. */
export function sortWords(words: WordListItem[]): WordListItem[] {
  return [...words].sort((a, b) => compareGerman(a.german, b.german));
}

export function formatDue(days: number): string {
  if (days <= 0) {
    return "due now";
  }

  if (days === 1) {
    return "due tomorrow";
  }

  return `due in ${days} days`;
}

/** One line under a word, e.g. "A1 · 3/4 correct · due tomorrow". */
export function describeWord(word: WordListItem): string {
  const parts: string[] = [];

  if (word.level) {
    parts.push(word.level);
  }

  if (word.attempts === 0) {
    parts.push("not practised yet");
  } else {
    parts.push(`${word.correct}/${word.attempts} correct`);

    if (word.due_in_days !== null) {
      parts.push(formatDue(word.due_in_days));
    }
  }

  return parts.join(" · ");
}