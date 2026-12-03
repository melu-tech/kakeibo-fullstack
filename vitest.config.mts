import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    // lib 層の純粋関数と DB アクセスの単体テストのみ。DOM は使わない。
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
