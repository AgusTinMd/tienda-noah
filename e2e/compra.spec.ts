import { PRODUCTOS, USUARIOS, ZONAS } from "./apoyo/datos";
import { esperarEmail } from "./apoyo/emails";
import {
  agregarDesdeCatalogo,
  completarDatos,
  completarDireccion,
  esperarPreciosEnvio,
  esperarResumen,
  irAlCheckout,
  numeroLegible,
  opcionEmpresa,
  pedidoPorToken,
  tokenDe,
  type NombreEmpresa,
} from "./apoyo/compra";
import { expect, test } from "./apoyo/fixtures";
import { aprobarPagoMercadoPago, interceptarPagoMercadoPago } from "./apoyo/mercadopago";
import { SESION } from "./apoyo/sesion";

/*
 * Compra de punta a punta: catálogo, ficha, carrito y checkout con envío. El precio del envío
 * depende de la zona (provincia) y de la empresa. El pago va por la pasarela falsa de Mercado
 * Pago y se aprueba con el webhook firmado.
 */

const [TUCUMAN, NOA] = ZONAS;
const STICKER = PRODUCTOS.sticker;
const COMPRADOR = USUARIOS.comprador;

const CLAVE: Record<NombreEmpresa, "andreani" | "correo"> = {
  Andreani: "andreani",
  "Correo Argentino": "correo",
};
const EMPRESA_EN_BASE: Record<NombreEmpresa, string> = {
  Andreani: "andreani",
  "Correo Argentino": "correo_argentino",
};

test.use({ storageState: SESION.comprador });

for (const empresa of ["Andreani", "Correo Argentino"] as const) {
  test(`compra un sticker físico con envío por ${empresa} y Mercado Pago`, async ({
    page,
    request,
    baseLimpia,
  }) => {
    void baseLimpia;
    const clave = CLAVE[empresa];
    const subtotal = STICKER.fisico.precio;

    await agregarDesdeCatalogo(page, STICKER, "Físico");
    await irAlCheckout(page);
    await completarDatos(page, { email: COMPRADOR.email, nombre: COMPRADOR.nombre });

    // Tucumán: los precios de la zona Tucumán. Arranca marcada la más barata (Correo).
    await completarDireccion(page, { provincia: "Tucumán", codigoPostal: "4000" });
    await esperarPreciosEnvio(page, {
      Andreani: TUCUMAN.andreani.precio,
      "Correo Argentino": TUCUMAN.correo.precio,
    });
    await expect(opcionEmpresa(page, "Correo Argentino")).toBeChecked();
    await opcionEmpresa(page, empresa).check();
    await esperarResumen(page, {
      empresa,
      envio: TUCUMAN[clave].precio,
      total: subtotal + TUCUMAN[clave].precio,
    });

    // Otra zona: cambian los precios de las dos empresas.
    await page.getByLabel("Código postal").fill("4400");
    await page.getByLabel("Provincia").selectOption("Salta");
    await esperarPreciosEnvio(page, {
      Andreani: NOA.andreani.precio,
      "Correo Argentino": NOA.correo.precio,
    });
    await opcionEmpresa(page, empresa).check();
    const total = subtotal + NOA[clave].precio;
    await esperarResumen(page, { empresa, envio: NOA[clave].precio, total });

    // Mercado Pago está elegido por defecto: el botón lleva al pago (interceptado).
    await expect(page.getByRole("radio", { name: /^Mercado Pago/ })).toBeChecked();
    const pago = interceptarPagoMercadoPago(page);
    await page.getByRole("button", { name: "Confirmar pedido" }).click();
    const { orderId, volver } = await pago;

    const token = tokenDe(volver);
    const antes = await pedidoPorToken(token);
    expect(antes).toMatchObject({
      estado: "pendiente_pago",
      empresaEnvio: EMPRESA_EN_BASE[empresa],
      costoEnvio: NOA[clave].precio,
      total,
      usuarioId: COMPRADOR.id,
    });

    await aprobarPagoMercadoPago(request, orderId);
    await page.goto(`${volver}?pago=aprobado`);
    await expect(
      page.getByRole("heading", { level: 1, name: "¡Gracias por tu compra!" }),
    ).toBeVisible();
    expect((await pedidoPorToken(token)).estado).toBe("pagado");

    const email = await esperarEmail({
      para: COMPRADOR.email,
      asunto: `Pago confirmado: pedido ${numeroLegible(antes.numero)}`,
    });
    expect(email.texto).toContain(token);
  });
}

test("un producto agotado no se puede agregar al carrito", async ({ page, baseLimpia }) => {
  void baseLimpia;
  await page.goto(`/tienda/${PRODUCTOS.pinAgotado.slug}`);
  await expect(
    page.getByRole("heading", { level: 1, name: PRODUCTOS.pinAgotado.nombre }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Agotado" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Agregar al carrito" })).toHaveCount(0);

  await page.goto("/carrito");
  await expect(page.getByRole("heading", { name: "Tu carrito está vacío" })).toBeVisible();
});
