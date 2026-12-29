import type { Article } from "./api";

// Filled backgrounds, used for buttons and article pills.
export const ARTICLE_STYLES: Record<Article, string> = {
  der: "bg-der text-white",
  die: "bg-die text-white",
  das: "bg-das text-white",
};

// Background colour only, used for bars in charts.
export const ARTICLE_BARS: Record<Article, string> = {
  der: "bg-der",
  die: "bg-die",
  das: "bg-das",
};

// The article colour as text. The fixed colours are too dark to read on the
// dark theme, so it switches to a lighter tint of the same colour there.
export const ARTICLE_TEXT: Record<Article, string> = {
  der: "text-der dark:text-blue-400",
  die: "text-die dark:text-rose-400",
  das: "text-das dark:text-green-400",
};