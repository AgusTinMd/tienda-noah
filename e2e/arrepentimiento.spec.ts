import { PRODUCTOS } from "./apoyo/datos";
import { esperarEmail } from "./apoyo/emails";
import {
  agregarDesdeCatalogo,
  CAMPO_EMAIL,
  completarDatos,
  completarDireccion,
  irAlCheckout,
  numeroLegible,
  pedidoPorToken,
  tokenDe,
} from "./apoyo/compra";
import { expect, test } from "./apoyo/fixtures";
import { SESION } from "./apoyo/sesion";

/*
 * Botón de arrepentimiento (Res. 424/2020): quien compró manda el formulario, le llega el
 * comprobante con el código, y el admin lo ve en el panel y le cambia el estado.
 */

const COMPRADORA = { nombre: "Ana Prueba", email: "ana.e2e@example.com" };

test("la compradora se arrepiente y el admin lo pasa a en curso desde el panel", async ({
  page,
  browser,
  baseLimpia,
  consultarBase,
}) => {
  void baseLimpia;

  // Una compra como invitada, por transferencia (queda reservada).
  await agregarDesdeCatalogo(page, PRODUCTOS.sticker, "Físico");
  await irAlCheckout(page);
  await completarDatos(page, COMPRADORA);
  await completarDireccion(page, { provincia: "Tucumán", codigoPostal: "4000" });
  await page.getByRole("radio", { name: /^Transferencia bancaria/ }).check();
  await page.getByRole("button", { name: "Confirmar pedido" }).click();
  await expect(page).toHaveURL(/\/pedido\/[^/]+$/);
  const pedido = await pedidoPorToken(tokenDe(page.url()));
  const numero = numeroLegible(pedido.numero);

  // El formulario de arrepentimiento.
  await page.goto("/arrepentimiento");
  await expect(
    page.getByRole("heading", { level: 1, name: "Botón de arrepentimiento" }),
  ).toBeVisible();
  await page.getByLabel("Número de pedido").fill(numero);
  await page.getByLabel(CAMPO_EMAIL).fill(COMPRADORA.email);
  await page.getByLabel("Nombre y apellido").fill(COMPRADORA.nombre);
  await page.getByLabel("Motivo (opcional)").fill("Me equivoqué de dibujo.");
  await page.getByRole("button", { name: "Arrepentirme de la compra" }).click();

  const confirmacion = page.getByRole("heading", {
    name: "Recibimos tu pedido de arrepentimiento",
  });
  await expect(confirmacion).toBeVisible();
  await expect(confirmacion).toBeFocused();

  const [solicitud] = await consultarBase<{ codigo: string; estado: string; pedidoId: string }>(
    `SELECT codigo, estado, "pedidoId" FROM solicitudes_arrepentimiento WHERE email = $1`,
    [COMPRADORA.email],
  );
  expect(solicitud).toMatchObject({ estado: "pendiente", pedidoId: pedido.id });
  await expect(page.getByText(solicitud.codigo, { exact: true })).toBeVisible();

  // El comprobante a la compradora y el aviso a la tienda.
  const comprobante = await esperarEmail({
    para: COMPRADORA.email,
    asunto: `Tu pedido de arrepentimiento: ${solicitud.codigo}`,
  });
  expect(comprobante.texto).toContain(numero);
  await esperarEmail({ asunto: `Arrepentimiento: ${numero} (${solicitud.codigo})` });

  // El admin lo ve en el panel y lo pasa a "En curso".
  const admin = await browser.newContext({ storageState: SESION.admin });
  try {
    const panel = await admin.newPage();
    await panel.goto("/panel/arrepentimientos");
    await panel.getByRole("link", { name: new RegExp(solicitud.codigo) }).click();
    await expect(panel.getByText(COMPRADORA.email).first()).toBeVisible();

    await panel.getByRole("combobox", { name: "Estado" }).selectOption({ label: "En curso" });
    await panel.getByLabel("Nota interna (opcional)").fill("Le escribí para coordinar el envío.");
    await panel.getByRole("button", { name: "Guardar" }).click();
    const guardado = panel.getByRole("status").filter({ hasText: "Guardado. Estado: en curso." });
    await expect(guardado).toBeVisible();
    await expect(guardado).toBeFocused();

    const [despues] = await consultarBase<{ estado: string; nota: string }>(
      "SELECT estado, nota FROM solicitudes_arrepentimiento WHERE codigo = $1",
      [solicitud.codigo],
    );
    expect(despues).toEqual({ estado: "en_curso", nota: "Le escribí para coordinar el envío." });
  } finally {
    await admin.close();
  }
});
