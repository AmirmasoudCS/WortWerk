import type { WordHistory } from "./api";

/** A UTC time from the API in the viewer's own time zone, e.g. "10 Dec 2026, 14:05". */
export function formatDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

/** Says when only the latest answers are listed, or null when all of them are. */
export function describeHistoryLimit(history: WordHistory): string | null {
  if (history.attempts <= history.answers.length) {
    return null;
  }

  return `Showing the latest ${history.answers.length} of ${history.attempts} answers.`;
}