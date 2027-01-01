import { test as base, expect } from "@playwright/test";
import { consultarBase, reiniciarBaseE2E } from "./base-e2e";
import { borrarEmails } from "./emails";

/**
 * `test` de las pruebas de punta a punta, con:
 * - `baseLimpia`: pedirlo vuelve a sembrar la base y borra los emails antes de la prueba
 *   (para recorridos que cambian datos: compras, panel). Tarda un par de segundos.
 * - `consultarBase`: SQL contra la base de las pruebas, para preparar o comprobar datos.
 *
 *   import { test, expect } from "./apoyo/fixtures";
 *   test("compra", async ({ page, baseLimpia }) => { ... });
 */
export const test = base.extend<{
  baseLimpia: void;
  consultarBase: typeof consultarBase;
}>({
  baseLimpia: async ({}, usar) => {
    reiniciarBaseE2E();
    borrarEmails();
    await usar();
  },
  consultarBase: async ({}, usar) => {
    await usar(consultarBase);
  },
});

export { expect };
