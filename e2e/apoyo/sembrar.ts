/**
 * Prepara la base de las pruebas de punta a punta. Lo llaman el setup global y el fixture
 * `baseLimpia` (con tsx, en un proceso aparte):
 *   npx tsx e2e/apoyo/sembrar.ts            → vacía la base y carga el seed
 *   npx tsx e2e/apoyo/sembrar.ts --migrar   → antes, aplica las migraciones
 */
import { migrarBaseE2E, reiniciarBaseE2E } from "./base";

async function main() {
  if (process.argv.includes("--migrar")) migrarBaseE2E();
  await reiniciarBaseE2E();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
