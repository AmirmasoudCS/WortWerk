import type { Forecast } from "./api";

export type ForecastBar = {
  label: string;
  description: string;
  count: number;
};

export function describeWords(count: number): string {
  return `${count} ${count === 1 ? "word" : "words"}`;
}

/** The bars of the forecast chart: due now, then one bar for each 24 hours. */
export function forecastBars(forecast: Forecast): ForecastBar[] {
  const bars: ForecastBar[] = [
    { label: "Now", description: "Now", count: forecast.due_now },
  ];

  forecast.days.forEach((count, index) => {
    const day = index + 1;

    bars.push({
      label: `${day}d`,
      description: day === 1 ? "In 1 day" : `In ${day} days`,
      count,
    });
  });

  return bars;
}

/** Reviews that become due within the days of the forecast (not counting due now). */
export function sumNextDays(forecast: Forecast): number {
  return forecast.days.reduce((sum, count) => sum + count, 0);
}