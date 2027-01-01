import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** WCAG 2.1, niveles A y AA (las de 2.1 se suman a las de 2.0). Sin reglas desactivadas. */
const REGLAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

/**
 * Pasa axe por la página tal como está y falla con una línea por elemento: regla, gravedad,
 * selector y qué falta. Es `soft`: la prueba sigue y muestra todos los problemas juntos.
 */
export async function revisarAccesibilidad(page: Page, que: string): Promise<void> {
  expect
    .soft(await problemasDeAccesibilidad(page), `Problemas de accesibilidad en ${que}`)
    .toEqual([]);
}

/** Los problemas que encuentra axe en la página, uno por elemento. */
export async function problemasDeAccesibilidad(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(REGLAS).analyze();
  return violations.flatMap((v) =>
    v.nodes.map((n) => {
      const falta = (n.failureSummary ?? v.help).replace(/\s+/g, " ").trim();
      return `[${v.id}] (${v.impact}) ${n.target.join(" ")}: ${falta}`;
    }),
  );
}
