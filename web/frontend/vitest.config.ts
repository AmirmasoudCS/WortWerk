import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Tests run without the Tailwind and PWA plugins from vite.config.ts.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
});