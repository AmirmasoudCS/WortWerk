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