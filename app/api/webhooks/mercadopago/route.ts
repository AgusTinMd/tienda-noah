import { procesarNotificacionPago } from "@/core/pagos/casos-de-uso";
import { atenderWebhook } from "@/infra/mercadopago/webhook";
import { dependenciasPagos } from "@/infra/servidor";

/**
 * Webhook de Mercado Pago (notification_url de cada preferencia). Verifica la firma,
 * consulta el pago a la API y registra el pago aprobado. Ver infra/mercadopago/webhook.ts.
 */
export async function POST(request: Request) {
  const r = await atenderWebhook(
    { url: new URL(request.url), headers: request.headers },
    process.env.MP_WEBHOOK_SECRET,
    (pagoId) => procesarNotificacionPago(dependenciasPagos(), pagoId),
  );
  return Response.json(r.cuerpo, { status: r.status });
}
