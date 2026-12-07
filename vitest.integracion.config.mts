import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["infra/**/*.integracion.test.ts"],
    environment: "node",
    globalSetup: ["infra/prisma/pruebas/preparar-esquema.ts"],
    // Comparten el esquema de pruebas: un archivo a la vez.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
  resolve: {
    tsconfigPaths: true,
  },
});
