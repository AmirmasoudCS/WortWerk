export function formatSeconds(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) {
    return "–";
  }

  return `${(ms / 1000).toFixed(1)} s`;
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Describe how many days a word's memory lasts, like "12.3 days". */
export function formatStability(days: number): string {
  if (days < 1) {
    return "under 1 day";
  }

  const rounded = Math.round(days * 10) / 10;

  return rounded === 1 ? "1 day" : `${rounded} days`;
}