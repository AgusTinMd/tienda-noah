import { procesarNotificacionPago } from "@/core/pagos/casos-de-uso";
import { atenderWebhook } from "@/infra/mercadopago/webhook";
import { dependenciasPagos } from "@/infra/servidor";

/**
 * Webhook de Mercado Pago (URL configurada en el panel, evento "Order (Mercado Pago)"). Verifica la firma,
 * consulta la order a la API y registra el pago aprobado. Ver infra/mercadopago/webhook.ts.
 */
export async function POST(request: Request) {
  const r = await atenderWebhook(
    { url: new URL(request.url), headers: request.headers },
    process.env.MP_WEBHOOK_SECRET,
    (orderId) => procesarNotificacionPago(dependenciasPagos(), orderId),
  );
  return Response.json(r.cuerpo, { status: r.status });
}
