import { test as setup } from "@playwright/test";
import { ingresarComo, SESION, type Rol } from "./apoyo/sesion";

/** Guarda la sesión del admin y la del comprador para que las pruebas empiecen ya adentro. */
for (const rol of Object.keys(SESION) as Rol[]) {
  setup(`sesión de ${rol}`, async ({ page }) => {
    await ingresarComo(page, rol);
    await page.context().storageState({ path: SESION[rol] });
  });
}
