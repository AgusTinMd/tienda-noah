import { PRODUCTOS, USUARIOS } from "./apoyo/datos";
import {
  agregarDesdeCatalogo,
  completarDatos,
  irAlCheckout,
  pedidoPorToken,
  tokenDe,
} from "./apoyo/compra";
import { cargarArchivoDigital, servirDescargas } from "./apoyo/descargas";
import { expect, test } from "./apoyo/fixtures";
import { aprobarPagoMercadoPago, interceptarPagoMercadoPago } from "./apoyo/mercadopago";
import { SESION } from "./apoyo/sesion";

/*
 * Compra de un digital: al aprobarse el pago, el archivo se baja desde Mi cuenta y la tienda
 * registra la primera descarga (un digital descargado ya no tiene arrepentimiento).
 */

const PRINT = PRODUCTOS.printDigital;
const ARCHIVO = { id: "e2e-archivo-print", nombre: "print-de-prueba.png" };

test.use({ storageState: SESION.comprador });

test("compra un print digital y lo descarga desde Mi cuenta", async ({
  page,
  request,
  baseLimpia,
  consultarBase,
}) => {
  void baseLimpia;
  await cargarArchivoDigital(PRINT.slug, ARCHIVO);

  await agregarDesdeCatalogo(page, PRINT);
  await irAlCheckout(page);
  await expect(page.getByText("Todo tu pedido es digital: no hay envío.")).toBeVisible();
  await completarDatos(page, {
    email: USUARIOS.comprador.email,
    nombre: USUARIOS.comprador.nombre,
  });

  const pago = interceptarPagoMercadoPago(page);
  await page.getByRole("button", { name: "Confirmar pedido" }).click();
  const { orderId, volver } = await pago;
  await aprobarPagoMercadoPago(request, orderId);

  await page.goto(`${volver}?pago=aprobado`);
  await expect(
    page.getByRole("heading", { level: 1, name: "¡Listo para descargar!" }),
  ).toBeVisible();
  const pedido = await pedidoPorToken(tokenDe(volver));
  expect(pedido.estado).toBe("entregado");

  const antes = await consultarBase<{ cantidadDescargas: number; primeraDescargaEn: Date | null }>(
    `SELECT "cantidadDescargas", "primeraDescargaEn" FROM descargas WHERE "pedidoId" = $1`,
    [pedido.id],
  );
  expect(antes).toEqual([{ cantidadDescargas: 0, primeraDescargaEn: null }]);

  // Desde Mi cuenta.
  const pedidas = await servirDescargas(page);
  await page.goto("/cuenta");
  const descargas = page.getByRole("region", { name: "Descargas" });
  await expect(descargas.getByText(PRINT.nombre)).toBeVisible();

  const bajada = page.waitForEvent("download");
  await descargas.getByRole("link", { name: `Descargar ${ARCHIVO.nombre}` }).click();
  expect((await bajada).suggestedFilename()).toBe(ARCHIVO.nombre);
  expect(pedidas).toHaveLength(1);
  expect(new URL(pedidas[0]).pathname).toContain(ARCHIVO.id);

  const [despues] = await consultarBase<{
    cantidadDescargas: number;
    primeraDescargaEn: Date | null;
  }>(`SELECT "cantidadDescargas", "primeraDescargaEn" FROM descargas WHERE "pedidoId" = $1`, [
    pedido.id,
  ]);
  expect(despues.cantidadDescargas).toBe(1);
  expect(despues.primeraDescargaEn).not.toBeNull();
});
