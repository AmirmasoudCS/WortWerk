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