import { PRODUCTOS } from "./apoyo/datos";
import { expect, test } from "./apoyo/fixtures";
import { SESION } from "./apoyo/sesion";

/** Prueba de humo: que la tienda levante con la base de las pruebas. */
test("la portada carga y un producto se abre", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.getByRole("link", { name: PRODUCTOS.sticker.nombre }).first().click();
  await expect(page).toHaveURL(new RegExp(`/tienda/${PRODUCTOS.sticker.slug}$`));
  await expect(
    page.getByRole("heading", { level: 1, name: PRODUCTOS.sticker.nombre }),
  ).toBeVisible();
});

test.describe("con sesión de admin", () => {
  test.use({ storageState: SESION.admin });

  test("entra al panel", async ({ page }) => {
    await page.goto("/panel");
    await expect(page).toHaveURL(/\/panel/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
