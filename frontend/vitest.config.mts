import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Resolve the `@/*` alias from tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    // Components need a DOM. Pure engine tests can opt out with a
    // `// @vitest-environment node` comment at the top of the file.
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts"],
  },
});
