import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "@tasklist/core": path.resolve(__dirname, "../../packages/core/src/index.ts"),
      "@tasklist/sync": path.resolve(__dirname, "../../packages/sync/src/index.ts")
    }
  },
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    testTimeout: 30000,
    hookTimeout: 30000,
    poolOptions: {
      threads: {
        singleThread: true
      }
    }
  }
});
