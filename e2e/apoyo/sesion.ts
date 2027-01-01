import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { USUARIOS } from "./datos";
import { CARPETA_SESIONES } from "./entorno";

export type Rol = keyof typeof USUARIOS;

/**
 * Archivos de storageState que deja e2e/sesiones.setup.ts. En una prueba:
 *   test.use({ storageState: SESION.admin });
 */
export const SESION: Record<Rol, string> = {
  admin: join(CARPETA_SESIONES, "admin.json"),
  comprador: join(CARPETA_SESIONES, "comprador.json"),
};

/** Inicia sesión con email y contraseña desde /ingresar, como lo haría una persona. */
export async function ingresarComo(page: Page, rol: Rol): Promise<void> {
  const u = USUARIOS[rol];
  await page.goto("/ingresar");
  const form = page.getByRole("region", { name: /^ingres/i });
  await form.getByLabel("Email").fill(u.email);
  await form.getByLabel("Contraseña").fill(u.contrasenia);
  await form.getByRole("button", { name: /ingresar/i }).click();
  await expect(page).not.toHaveURL(/\/ingresar/);
}
