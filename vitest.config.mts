import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "core/**/*.test.ts",
      "infra/**/*.test.ts",
      "cliente/**/*.test.ts",
      "componentes/**/*.test.ts",
      "app/**/*.test.ts",
      "emails/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    // Los de integración necesitan la base: se corren aparte con `npm run test:integracion`.
    exclude: ["**/node_modules/**", "**/*.integracion.test.ts"],
    environment: "node",
  },
  resolve: {
    tsconfigPaths: true,
  },
});
