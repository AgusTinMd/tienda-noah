import { createHmac } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { conEstado, HOST_PAGO_FALSO } from "@/infra/e2e/pasarela-falsa";
import { SECRETO_WEBHOOK_MP } from "./entorno";

/*
 * Mercado Pago en las pruebas: nunca se llama a la API real. El servidor (E2E=1) usa la
 * pasarela falsa de infra/e2e/pasarela-falsa.ts, cuyo link de pago apunta a HOST_PAGO_FALSO.
 */

export interface PagoInterceptado {
  /** Id de la order pendiente que creó el servidor. */
  orderId: string;
  /** URL de seguimiento del pedido (adonde vuelve Mercado Pago). */
  volver: string;
}

/**
 * Intercepta el redirect al checkout de Mercado Pago: la prueba se detiene ahí, como si el
 * comprador estuviera en la pantalla de pago. Llamarla antes de la acción que redirige.
 *
 *   const pago = interceptarPagoMercadoPago(page);
 *   await page.getByRole("button", { name: "Pagar" }).click();
 *   const { orderId, volver } = await pago;
 */
export async function interceptarPagoMercadoPago(page: Page): Promise<PagoInterceptado> {
  return new Promise<PagoInterceptado>((resolver) => {
    void page.route(`https://${HOST_PAGO_FALSO}/**`, async (ruta) => {
      const url = new URL(ruta.request().url());
      resolver({
        orderId: url.pathname.split("/").at(-1) ?? "",
        volver: url.searchParams.get("volver") ?? "",
      });
      await ruta.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><title>Mercado Pago (prueba)</title><h1>Checkout de prueba</h1>",
      });
    });
  });
}

/** x-signature como la arma Mercado Pago: HMAC-SHA256 de id, request-id y ts. */
export function firmaWebhook(dataId: string, requestId: string, ts: string): string {
  const manifiesto = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", SECRETO_WEBHOOK_MP).update(manifiesto).digest("hex");
  return `ts=${ts},v1=${v1}`;
}

/**
 * Simula que Mercado Pago aprobó el pago: manda al servidor el webhook firmado de la order en
 * estado aprobado. El servidor la "consulta" a la pasarela falsa y registra el pago.
 */
export async function aprobarPagoMercadoPago(
  request: APIRequestContext,
  orderId: string,
): Promise<Record<string, unknown>> {
  const aprobada = conEstado(orderId, "aprobado");
  const requestId = `e2e-${Date.now()}`;
  const ts = String(Math.floor(Date.now() / 1000));
  const r = await request.post(`/api/webhooks/mercadopago?type=order&data.id=${aprobada}`, {
    headers: {
      "x-signature": firmaWebhook(aprobada, requestId, ts),
      "x-request-id": requestId,
      "content-type": "application/json",
    },
    data: { type: "order", data: { id: aprobada } },
  });
  expect(r.status(), await r.text()).toBe(200);
  return (await r.json()) as Record<string, unknown>;
}
