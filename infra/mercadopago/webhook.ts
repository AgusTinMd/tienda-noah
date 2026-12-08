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
 * 2. Solo procesa avisos de pagos (`type=payment`); el resto se acepta y se ignora.
 * 3. Delega en `procesar`, que consulta el pago a la API (el cuerpo del aviso no se usa).
 * Responde 500 cuando conviene que Mercado Pago reintente (conflicto o error inesperado).
 */
export async function atenderWebhook(
  entrada: NotificacionEntrante,
  secreto: string | undefined,
  procesar: (pagoId: string) => Promise<ResultadoNotificacion>,
): Promise<RespuestaWebhook> {
  if (!secreto) {
    console.error("[webhook mercadopago] Falta MP_WEBHOOK_SECRET: se rechazan los avisos.");
    return { status: 401, cuerpo: { error: "no_autorizado" } };
  }

  const dataId = entrada.url.searchParams.get("data.id");
  try {
    // Sin tolerancia de tiempo: la firma ya ata el aviso a un pago, el pago se consulta a la
    // API y el registro es idempotente, así que repetir un aviso no tiene efecto.
    WebhookSignatureValidator.validate({
      xSignature: entrada.headers.get("x-signature"),
      xRequestId: entrada.headers.get("x-request-id"),
      dataId,
      secret: secreto,
    });
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      console.warn(`[webhook mercadopago] Firma inválida: ${error.reason}`);
      return { status: 401, cuerpo: { error: "firma_invalida" } };
    }
    throw error;
  }

  const tipo = entrada.url.searchParams.get("type") ?? entrada.url.searchParams.get("topic");
  if (tipo !== "payment") return { status: 200, cuerpo: { ignorado: tipo ?? "sin_tipo" } };
  if (!dataId || !/^\d+$/.test(dataId)) return { status: 400, cuerpo: { error: "pago_invalido" } };

  try {
    const r = await procesar(dataId);
    if (r.resultado === "reintentar") return { status: 500, cuerpo: { error: "reintentar" } };
    if (r.resultado === "monto_distinto") {
      console.warn(`[webhook mercadopago] Pago ${dataId} con monto distinto al del pedido.`);
    }
    return { status: 200, cuerpo: { ...r } };
  } catch (error) {
    console.error(`[webhook mercadopago] Falló el pago ${dataId}:`, error);
    return { status: 500, cuerpo: { error: "error_interno" } };
  }
}
