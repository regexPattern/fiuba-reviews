import { createRequire } from "node:module";
import path from "node:path";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
const serverOnlyEmpty = path.join(path.dirname(require.resolve("server-only")), "empty.js");

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: { "server-only": serverOnlyEmpty }
  },
  test: {
    env: {
      SKIP_ENV_VALIDATION: "1",
      DATABASE_URL: "postgres://test:test@localhost:5432/test",
      LOG_LEVEL: "error"
    }
  }
});
