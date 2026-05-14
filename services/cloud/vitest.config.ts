import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@tasklist/core": fileURLToPath(
        new URL("../../packages/core/src/index.ts", import.meta.url)
      ),
      "@tasklist/sync": fileURLToPath(
        new URL("../../packages/sync/src/index.ts", import.meta.url)
      )
    }
  },
  test: {
    environment: "node"
  }
});
