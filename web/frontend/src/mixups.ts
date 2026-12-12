import type { MixupPair, Mixups } from "./api";

export function describeTimes(count: number): string {
  return `${count} ${count === 1 ? "time" : "times"}`;
}

/** A rate like 20 as "20%". Rates below 1 are shown as "<1%". */
export function formatRate(rate: number): string {
  return rate < 1 ? "<1%" : `${Math.round(rate)}%`;
}

/** Text for screen readers, e.g. "Correct answer die, your answer der: 4 times, 20%". */
export function describeMixup(pair: MixupPair): string {
  return `Correct answer ${pair.correct}, your answer ${pair.chosen}: ${describeTimes(pair.count)}, ${formatRate(pair.rate)}`;
}

/** Bar width in percent. The highest rate gets a full bar; no bar is invisible. */
export function barWidth(pair: MixupPair, pairs: MixupPair[]): number {
  const highest = Math.max(...pairs.map((other) => other.rate));

  if (highest <= 0) {
    return 0;
  }

  return Math.max(4, (pair.rate / highest) * 100);
}

/** The sentence about the most frequent mix-up, or null when there is none. */
export function describeTopMixup(mixups: Mixups): string | null {
  const top = mixups.pairs[0];

  if (!top) {
    return null;
  }

  return `You most often pick ${top.chosen} for ${top.correct} words.`;
}