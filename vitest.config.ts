import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["core/**/*.test.ts", "infra/**/*.test.ts", "cliente/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
