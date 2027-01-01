import { defineConfig, devices } from "@playwright/test";
import { CARPETA_SESIONES, entornoServidor, URL_BASE } from "./e2e/apoyo/entorno";

/*
 * Pruebas de punta a punta (ver e2e/README.md). Corren contra `next start` con E2E=1 y una base
 * descartable que el setup global migra y vuelve a sembrar. Vitest no mira e2e/ y Playwright
 * solo toma *.spec.ts y *.setup.ts de e2e/.
 */
const enCI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  testMatch: /.*\.(spec|setup)\.ts$/,
  outputDir: "e2e/.salida/resultados",
  // Comparten una base: un archivo a la vez, sin pruebas en paralelo que se pisen los datos.
  fullyParallel: false,
  workers: 1,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: enCI
    ? [["github"], ["list"], ["html", { outputFolder: "e2e/.salida/reporte", open: "never" }]]
    : [["list"], ["html", { outputFolder: "e2e/.salida/reporte", open: "never" }]],
  globalSetup: "./e2e/setup-global.ts",
  use: {
    baseURL: URL_BASE,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    // Inicia sesión como admin y como comprador y guarda las cookies (storageState).
    { name: "sesiones", testMatch: /.*\.setup\.ts$/ },
    {
      name: "chromium",
      testMatch: /.*\.spec\.ts$/,
      dependencies: ["sesiones"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // `npm run build` antes (lo hace test:e2e y el job de CI). next start lee el .env, pero las
    // variables de acá mandan: ninguna clave real llega al servidor de las pruebas.
    command: "npx next start",
    url: URL_BASE,
    env: entornoServidor(),
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
  metadata: { sesiones: CARPETA_SESIONES },
});
