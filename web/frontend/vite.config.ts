import { readFileSync } from "node:fs";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Tests run without the Tailwind and PWA plugins from vite.config.ts.
export default defineConfig({
  plugins: [react()],
  // The stylesheet text for src/contrast.test.ts (css: false empties CSS imports).
  define: {
    __INDEX_CSS__: JSON.stringify(readFileSync("src/index.css", "utf-8")),
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});