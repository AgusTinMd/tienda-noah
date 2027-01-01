import type { Page } from "@playwright/test";
import { esperarEmail } from "./apoyo/emails";
import { expect, test } from "./apoyo/fixtures";

/*
 * Cuenta con email y contraseña: crear, salir, ingresar y elegir otra contraseña con el link
 * del email. Todo con una cuenta nueva (el seed no la tiene).
 */

const NUEVA = {
  nombre: "Lucía Prueba",
  email: "lucia.e2e@example.com",
  contrasenia: "lucia-e2e-Prueba1",
  otra: "lucia-e2e-Otra2",
};

const crearCuenta = (page: Page) => page.getByRole("region", { name: "Creá tu cuenta" });
const ingresar = (page: Page) => page.getByRole("region", { name: "Ingresá" });

async function ingresarCon(page: Page, email: string, contrasenia: string) {
  await page.goto("/ingresar");
  const form = ingresar(page);
  await form.getByLabel("Email").fill(email);
  await form.getByLabel("Contraseña").fill(contrasenia);
  await form.getByRole("button", { name: "Ingresar" }).click();
}

async function salir(page: Page) {
  await page.getByRole("button", { name: "Salir" }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/cuenta");
  await expect(page).toHaveURL(/\/ingresar/);
}

test("crea una cuenta, sale, vuelve a entrar y elige otra contraseña con el link del email", async ({
  page,
  baseLimpia,
}) => {
  void baseLimpia;
  await page.goto("/ingresar");
  const form = crearCuenta(page);
  await form.getByLabel("Nombre").fill(NUEVA.nombre);
  await form.getByLabel("Email").fill(NUEVA.email);
  await form.getByLabel("Contraseña").fill(NUEVA.contrasenia);
  await form.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hola, Lucía" })).toBeVisible();
  await esperarEmail({ para: NUEVA.email, asunto: /^Confirmá tu email/ });

  await salir(page);

  await ingresarCon(page, NUEVA.email, NUEVA.contrasenia);
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hola, Lucía" })).toBeVisible();

  await salir(page);

  // Recuperar: el link llega por email y sirve una vez.
  await page.goto("/recuperar");
  await page.getByLabel("Email de tu cuenta").fill(NUEVA.email);
  await page.getByRole("button", { name: "Mandarme el link" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Si hay una cuenta con ese email" }),
  ).toBeVisible();

  const email = await esperarEmail({ para: NUEVA.email, asunto: /contraseña nueva/ });
  const link = /https?:\/\/\S+\/recuperar\/[^\s"<>)]+/.exec(email.texto)?.[0];
  expect(link, "el email trae el link para elegir otra contraseña").toBeTruthy();

  await page.goto(link!);
  await expect(
    page.getByRole("heading", { level: 1, name: "Elegí una contraseña nueva" }),
  ).toBeVisible();
  await page.getByLabel("Contraseña nueva").fill(NUEVA.otra);
  await page.getByLabel("Repetila").fill(NUEVA.otra);
  await page.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);

  await salir(page);

  // La contraseña vieja ya no sirve; la nueva sí.
  await ingresarCon(page, NUEVA.email, NUEVA.contrasenia);
  await expect(ingresar(page).getByRole("alert")).toHaveText(
    "El email o la contraseña no son correctos.",
  );
  await ingresarCon(page, NUEVA.email, NUEVA.otra);
  await expect(page).toHaveURL(/\/cuenta$/);

  // El link ya se usó: no sirve de nuevo.
  await salir(page);
  await page.goto(link!);
  await page.getByLabel("Contraseña nueva").fill("lucia-e2e-Tercera3");
  await page.getByLabel("Repetila").fill("lucia-e2e-Tercera3");
  await page.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "El link venció o ya se usó." }),
  ).toBeVisible();
});

test("con un email inválido, marca el campo y no crea la cuenta", async ({
  page,
  consultarBase,
}) => {
  await page.goto("/ingresar");
  const form = crearCuenta(page);
  await form.getByLabel("Nombre").fill(NUEVA.nombre);
  await form.getByLabel("Email").fill("lucia@ejemplo");
  await form.getByLabel("Contraseña").fill(NUEVA.contrasenia);
  await form.getByRole("button", { name: "Crear cuenta" }).click();

  const email = form.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("Falta el final del email, como .com o .com.ar.");
  await expect(email).toBeFocused();
  await expect(page).toHaveURL(/\/ingresar/);
  expect(
    await consultarBase("SELECT id FROM usuarios WHERE email = $1", ["lucia@ejemplo"]),
  ).toHaveLength(0);
});
