import { expect, type Locator, type Page } from "@playwright/test";
import { formatearPrecio } from "@/componentes/formato";
import { consultarBase } from "./base-e2e";

/*
 * Pasos de compra que comparten varios recorridos: agregar desde la ficha, completar el
 * checkout y leer el pedido que quedó. Todo por rol y texto, como lo usaría una persona.
 */

export type NombreEmpresa = "Andreani" | "Correo Argentino";

/**
 * El campo "Email" de un formulario ("Email (obligatorio)"), sin confundirlo con el "Tu email"
 * del newsletter del pie.
 */
export const CAMPO_EMAIL = /^Email\b/;

/** Abre la ficha del producto desde el catálogo y lo agrega al carrito. */
export async function agregarDesdeCatalogo(
  page: Page,
  producto: { nombre: string; slug: string },
  formato?: "Físico" | "PNG digital",
): Promise<void> {
  await page.goto("/tienda");
  await page.getByRole("link", { name: producto.nombre }).first().click();
  await expect(page).toHaveURL(new RegExp(`/tienda/${producto.slug}$`));
  await expect(page.getByRole("heading", { level: 1, name: producto.nombre })).toBeVisible();
  const agregar = page.getByRole("button", { name: "Agregar al carrito" });
  await expect(agregar).toBeEnabled();
  // Con un solo formato a la venta (p. ej. el digital todavía sin archivo) no hay selector.
  const radio = page.getByRole("radio", { name: new RegExp(`^${formato}`) });
  if (formato && (await radio.count()) > 0) {
    // El radio va oculto a la vista (sr-only) y se elige tocando su tarjeta: se le manda el
    // clic directo, como el de la etiqueta.
    if (!(await radio.isChecked())) await radio.dispatchEvent("click");
    await expect(radio).toBeChecked();
  }
  await agregar.click();
  await expect(
    page.getByRole("status").getByText("¡Listo! Lo agregaste al carrito."),
  ).toBeVisible();
}

/** Del carrito al checkout. */
export async function irAlCheckout(page: Page): Promise<void> {
  await page.goto("/carrito");
  await page.getByRole("link", { name: "Iniciar compra" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
}

export async function completarDatos(page: Page, d: { email: string; nombre: string }) {
  await page.getByLabel(CAMPO_EMAIL).fill(d.email);
  await page.getByLabel("Nombre y apellido").fill(d.nombre);
}

/** Completa la dirección; el envío se cotiza al elegir la provincia. */
export async function completarDireccion(
  page: Page,
  d: { provincia: string; codigoPostal: string; calle?: string; ciudad?: string },
) {
  await page.getByLabel("Código postal").fill(d.codigoPostal);
  await page.getByLabel("Calle, número, piso y depto").fill(d.calle ?? "Calle de prueba 123");
  await page.getByLabel("Ciudad o localidad").fill(d.ciudad ?? "Ciudad de prueba");
  await page.getByLabel("Provincia").selectOption(d.provincia);
}

/** El radio de la empresa en "¿Con qué empresa te lo mandamos?". */
export const opcionEmpresa = (page: Page, empresa: NombreEmpresa): Locator =>
  page
    .getByRole("group", { name: "¿Con qué empresa te lo mandamos?" })
    .getByRole("radio", { name: new RegExp(`^${empresa}`) });

/** Comprueba el precio de cada empresa para la dirección cotizada. */
export async function esperarPreciosEnvio(
  page: Page,
  precios: Record<NombreEmpresa, number>,
): Promise<void> {
  for (const [empresa, precio] of Object.entries(precios) as [NombreEmpresa, number][]) {
    await expect(opcionEmpresa(page, empresa)).toHaveAccessibleName(
      new RegExp(`${formatearPrecio(precio).replace(/[.$]/g, "\\$&")}$`),
    );
  }
}

/** La caja "Resumen" del checkout. */
export const resumen = (page: Page): Locator => page.getByRole("region", { name: "Resumen" });

/** Comprueba la fila del envío y el total del resumen. */
export async function esperarResumen(
  page: Page,
  d: { empresa: NombreEmpresa; envio: number; total: number },
): Promise<void> {
  const caja = resumen(page);
  await expect(caja.getByRole("term").filter({ hasText: `Envío (${d.empresa})` })).toBeVisible();
  await expect(
    caja.getByRole("definition").filter({ hasText: formatearPrecio(d.envio) }),
  ).toHaveCount(1);
  await expect(caja.getByRole("definition").last()).toHaveText(formatearPrecio(d.total));
}

/** El pedido por su token de seguimiento (el de la URL /pedido/<token>). */
export async function pedidoPorToken(token: string) {
  const [p] = await consultarBase<{
    id: string;
    numero: number;
    estado: string;
    empresaEnvio: string | null;
    costoEnvio: number;
    total: number;
    usuarioId: string | null;
  }>(
    `SELECT id, numero, estado, "empresaEnvio", "costoEnvio", total, "usuarioId"
       FROM pedidos WHERE "tokenSeguimiento" = $1`,
    [token],
  );
  return p;
}

/** "NS-0001". */
export const numeroLegible = (numero: number) => `NS-${String(numero).padStart(4, "0")}`;

/** El token de una URL de seguimiento (absoluta o relativa). */
export const tokenDe = (url: string) =>
  decodeURIComponent(new URL(url, "http://x").pathname.split("/").at(-1) ?? "");
