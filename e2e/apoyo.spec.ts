import { idDeOrderFalsa } from "@/infra/e2e/pasarela-falsa";
import { USUARIOS } from "./apoyo/datos";
import { esperarEmail } from "./apoyo/emails";
import { expect, test } from "./apoyo/fixtures";
import { aprobarPagoMercadoPago } from "./apoyo/mercadopago";

/*
 * Que las ayudas de las pruebas anden: la base sembrada, los emails capturados y el webhook
 * firmado de Mercado Pago. Los recorridos de compra van en sus propios archivos.
 */

test("la base tiene el seed de las pruebas", async ({ baseLimpia, consultarBase }) => {
  void baseLimpia;
  const usuarios = await consultarBase<{ email: string; rol: string }>(
    "SELECT email, rol FROM usuarios ORDER BY email",
  );
  expect(usuarios).toEqual([
    { email: USUARIOS.admin.email, rol: "admin" },
    { email: USUARIOS.comprador.email, rol: "cliente" },
  ]);
  const tarifas = await consultarBase<{ n: string }>(
    "SELECT count(*)::text AS n FROM tarifas_envio",
  );
  expect(tarifas[0].n).toBe("6");
  const legales = await consultarBase("SELECT id FROM datos_legales");
  expect(legales).toHaveLength(1);
});

test("los emails quedan capturados sin mandarse", async ({ page, baseLimpia }) => {
  void baseLimpia;
  await page.goto("/recuperar");
  await page.getByLabel("Email de tu cuenta").fill(USUARIOS.comprador.email);
  await page.getByRole("button", { name: /enviar|mandar/i }).click();
  const email = await esperarEmail({ para: USUARIOS.comprador.email });
  expect(email.texto).toContain("/recuperar/");
});

test("el webhook de Mercado Pago acepta la firma de las pruebas y rechaza una sin firma", async ({
  request,
}) => {
  // Una order aprobada de un pedido que no existe: la firma vale y la pasarela falsa la lee.
  const orderId = idDeOrderFalsa("pendiente", "pedido-inexistente", 1000);
  expect(await aprobarPagoMercadoPago(request, orderId)).toEqual({ resultado: "sin_pedido" });

  const sinFirma = await request.post(`/api/webhooks/mercadopago?type=order&data.id=${orderId}`);
  expect(sinFirma.status()).toBe(401);
});
