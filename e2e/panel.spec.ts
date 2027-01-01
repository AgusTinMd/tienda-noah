import { PRODUCTOS, USUARIOS, ZONAS } from "./apoyo/datos";
import {
  agregarDesdeCatalogo,
  completarDatos,
  completarDireccion,
  esperarPreciosEnvio,
  irAlCheckout,
} from "./apoyo/compra";
import { expect, test } from "./apoyo/fixtures";
import { SESION } from "./apoyo/sesion";

/*
 * Panel de la tienda: lo que edita el admin llega a la tienda (datos legales y tarifas de
 * envío), y una cuenta que no es admin no entra.
 */

const [TUCUMAN] = ZONAS;

test.describe("con sesión de admin", () => {
  test.use({ storageState: SESION.admin });

  test("edita un dato legal y la página pública lo muestra", async ({ page, baseLimpia }) => {
    void baseLimpia;
    const razonSocial = "Noah Estudio de Prueba";

    await page.goto("/panel/datos-legales");
    await expect(page.getByRole("heading", { level: 1, name: "Datos legales" })).toBeVisible();
    const campo = page.getByLabel("Nombre o razón social");
    await campo.fill(razonSocial);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(
      page.getByText("Listo: guardaste los datos legales. Las páginas ya muestran lo nuevo."),
    ).toBeVisible();
    await expect(campo).toHaveValue(razonSocial);

    await page.goto("/terminos-y-condiciones");
    await expect(page.getByText(razonSocial).first()).toBeVisible();
  });

  test("edita la tarifa de Andreani de una zona y el checkout la usa", async ({
    page,
    browser,
    baseLimpia,
  }) => {
    void baseLimpia;
    const nuevo = 320000;

    await page.goto("/panel/zonas");
    await page.getByRole("link", { name: TUCUMAN.nombre, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: TUCUMAN.nombre })).toBeVisible();
    const andreani = page.getByRole("group", { name: "Andreani", exact: true });
    await andreani.getByLabel("Precio ($)").fill("3.200");
    await page.getByRole("button", { name: "Guardar zona" }).click();
    await expect(page.getByText("Listo: guardaste la zona.")).toBeVisible();

    // Un comprador ve la tarifa nueva en el checkout (y la de Correo sigue igual).
    const comprador = await browser.newContext({ storageState: SESION.comprador });
    try {
      const tienda = await comprador.newPage();
      await agregarDesdeCatalogo(tienda, PRODUCTOS.sticker, "Físico");
      await irAlCheckout(tienda);
      await completarDatos(tienda, {
        email: USUARIOS.comprador.email,
        nombre: USUARIOS.comprador.nombre,
      });
      await completarDireccion(tienda, { provincia: "Tucumán", codigoPostal: "4000" });
      await esperarPreciosEnvio(tienda, {
        Andreani: nuevo,
        "Correo Argentino": TUCUMAN.correo.precio,
      });
    } finally {
      await comprador.close();
    }
  });
});

test.describe("con sesión de un comprador", () => {
  test.use({ storageState: SESION.comprador });

  test("no puede entrar al panel", async ({ page }) => {
    // El panel responde "no existe" (notFound): con el streaming, el status puede llegar como 200,
    // así que se mira la página.
    // Primero el texto de "no encontrada": así los toHaveCount(0) no pasan si la página falla
    // por otra razón.
    for (const ruta of ["/panel", "/panel/datos-legales"]) {
      await page.goto(ruta);
      await expect(page.getByText(/could not be found|no encontramos/i).first()).toBeVisible();
      await expect(page.getByRole("heading", { name: "Datos legales" })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Secciones del panel" })).toHaveCount(0);
    }
  });
});
