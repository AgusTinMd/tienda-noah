import { InvalidWebhookSignatureError, WebhookSignatureValidator } from "mercadopago";
import type { ResultadoNotificacion } from "@/core/pagos/casos-de-uso";

export interface NotificacionEntrante {
  url: URL;
  headers: Headers;
}

export interface RespuestaWebhook {
  status: number;
  cuerpo: Record<string, unknown>;
}

/**
 * Atiende un webhook de Mercado Pago:
 * 1. Verifica la firma `x-signature` con el secreto de webhooks. Lo que no valida → 401.
 * 2. Solo procesa avisos de orders (`type=order`, evento "Order (Mercado Pago)" del panel);
 *    el resto se acepta y se ignora.
 * 3. Delega en `procesar`, que consulta la order a la API (el cuerpo del aviso no se usa).
 * Responde 500 cuando conviene que Mercado Pago reintente (conflicto o error inesperado).
 */
export async function atenderWebhook(
  entrada: NotificacionEntrante,
  secreto: string | undefined,
  procesar: (orderId: string) => Promise<ResultadoNotificacion>,
): Promise<RespuestaWebhook> {
  if (!secreto) {
    console.error("[webhook mercadopago] Falta MP_WEBHOOK_SECRET: se rechazan los avisos.");
    return { status: 401, cuerpo: { error: "no_autorizado" } };
  }

  const dataId = entrada.url.searchParams.get("data.id");
  const firma = firmaValida(entrada, dataId, secreto);
  if (firma !== true) {
    console.warn(`[webhook mercadopago] Firma inválida: ${firma}`);
    return { status: 401, cuerpo: { error: "firma_invalida" } };
  }

  const tipo = entrada.url.searchParams.get("type") ?? entrada.url.searchParams.get("topic");
  if (tipo !== "order") return { status: 200, cuerpo: { ignorado: tipo ?? "sin_tipo" } };
  if (!dataId || !/^[A-Za-z0-9]+$/.test(dataId)) {
    return { status: 400, cuerpo: { error: "order_invalida" } };
  }

  try {
    const r = await procesar(dataId);
    if (r.resultado === "reintentar") return { status: 500, cuerpo: { error: "reintentar" } };
    if (r.resultado === "monto_distinto") {
      console.warn(`[webhook mercadopago] Order ${dataId} con monto distinto al del pedido.`);
    }
    if (r.resultado === "pago_duplicado") {
      console.warn(
        `[webhook mercadopago] Order ${dataId} pagada con el pedido ya pagado: cobro doble.`,
      );
    }
    return { status: 200, cuerpo: { ...r } };
  } catch (error) {
    console.error(`[webhook mercadopago] Falló la order ${dataId}:`, error);
    return { status: 500, cuerpo: { error: "error_interno" } };
  }
}

/**
 * Verifica x-signature con el validador del SDK. Mercado Pago firma el `data.id` en minúsculas
 * cuando es alfanumérico (los ids de order lo son), así que se prueba tal cual y en minúsculas.
 * Sin tolerancia de tiempo: la firma ata el aviso a una order, la order se consulta a la API y
 * el registro es idempotente, así que repetir un aviso no tiene efecto.
 */
function firmaValida(
  entrada: NotificacionEntrante,
  dataId: string | null,
  secreto: string,
): true | string {
  const candidatos = dataId ? [...new Set([dataId, dataId.toLowerCase()])] : [dataId];
  let motivo = "desconocido";
  for (const id of candidatos) {
    try {
      WebhookSignatureValidator.validate({
        xSignature: entrada.headers.get("x-signature"),
        xRequestId: entrada.headers.get("x-request-id"),
        dataId: id,
        secret: secreto,
      });
      return true;
    } catch (error) {
      if (!(error instanceof InvalidWebhookSignatureError)) throw error;
      motivo = error.reason;
    }
  }
  return motivo;
}
