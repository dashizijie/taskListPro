import path from "node:path";

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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
    setupFiles: "./src/test/setup.ts"
  }
});
