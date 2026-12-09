import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { setPrefersDark, setVibrate } from "./helpers";

beforeEach(() => {
  setPrefersDark(false);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  setVibrate(undefined);

  const root = document.documentElement;
  root.className = "";
  root.style.colorScheme = "";
  delete root.dataset.accent;

  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});