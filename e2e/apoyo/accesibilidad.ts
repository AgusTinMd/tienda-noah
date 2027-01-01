import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** WCAG 2.1, niveles A y AA (las de 2.1 se suman a las de 2.0). Sin reglas desactivadas. */
const REGLAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const enUnaLinea = (texto: string) => texto.replace(/\s+/g, " ").trim();

/** Lo que encontró axe, una línea por elemento: regla, selector y motivo. */
export interface ResultadoAxe {
  problemas: string[];
  /** Lo que axe no pudo decidir solo: hay que mirarlo a mano. */
  sinDecidir: string[];
}

export async function pasarAxe(page: Page): Promise<ResultadoAxe> {
  const { violations, incomplete } = await new AxeBuilder({ page }).withTags(REGLAS).analyze();
  return {
    problemas: violations.flatMap((v) =>
      v.nodes.map(
        (n) =>
          `[${v.id}] (${v.impact}) ${n.target.join(" ")}: ${enUnaLinea(n.failureSummary ?? v.help)}`,
      ),
    ),
    sinDecidir: incomplete.flatMap((i) =>
      i.nodes.map((n) => {
        const motivos = [...n.any, ...n.all, ...n.none].map((c) => c.message).join("; ");
        return `[${i.id}] ${n.target.join(" ")}: ${enUnaLinea(motivos || i.help)}`;
      }),
    ),
  };
}

/**
 * Pasa axe por la página tal como está. Falla con todos los problemas juntos (es `soft`: la
 * prueba sigue). Lo que axe no puede decidir no la hace fallar, pero se informa: en la consola,
 * que queda en el log del job aunque pase, y en el reporte, que en CI solo se sube si algo falla.
 */
export async function revisarAccesibilidad(page: Page, que: string): Promise<void> {
  const { problemas, sinDecidir } = await pasarAxe(page);
  for (const caso of sinDecidir) {
    console.log(`axe sin decidir · ${que} · ${caso}`);
    test.info().annotations.push({ type: "axe sin decidir", description: `${que}: ${caso}` });
  }
  expect.soft(problemas, `Problemas de accesibilidad en ${que}`).toEqual([]);
}

/**
 * Espera a que no quede nada cargando: bloques grises (`animate-pulse`), zonas con `aria-busy` y
 * los "Cargando…" del panel. Los esqueletos no tienen rol ni texto, por eso van por clase.
 */
export async function esperarSinEsqueletos(page: Page): Promise<void> {
  await expect(page.locator('.animate-pulse, [aria-busy="true"]')).toHaveCount(0);
  await expect(page.getByText(/^Cargando/)).toHaveCount(0);
}
