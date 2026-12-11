import {
  avisarNoah,
  registrarPagoAprobado,
  type DependenciasPedidos,
} from "../pedidos/casos-de-uso";
import type { Pedido } from "../pedidos/tipos";
import type { EstadoPagoInformado, ItemCobro, PasarelaMercadoPago } from "./puertos";

export interface DependenciasPagos {
  pedidos: DependenciasPedidos;
  pasarela: PasarelaMercadoPago;
}

/** Los pagos se cobran en pesos: cualquier otra moneda no cuenta como pago del pedido. */
const MONEDA = "ARS";

export type ResultadoInicioPago =
  | { ok: true; urlPago: string }
  | { ok: false; error: "no_existe" | "transicion_invalida" | "vencido" };

function itemsDeCobro(pedido: Pedido): ItemCobro[] {
  const items = pedido.items.map((i) => ({
    id: `${i.productoId}-${i.formato}`,
    titulo: i.formato === "digital" ? `${i.nombreProducto} (digital)` : i.nombreProducto,
    cantidad: i.cantidad,
    precioUnitario: i.precioUnitario,
  }));
  // El envío va como un ítem más: así el total del cobro es exactamente el del pedido.
  if (pedido.costoEnvio > 0) {
    items.push({ id: "envio", titulo: "Envío", cantidad: 1, precioUnitario: pedido.costoEnvio });
  }
  return items;
}

/**
 * Crea el cobro de Checkout Pro (una order) de un pedido de Mercado Pago que sigue reservado.
 * Devuelve la URL a la que se redirige al cliente.
 */
export async function iniciarPagoMercadoPago(
  deps: DependenciasPagos,
  pedidoId: string,
): Promise<ResultadoInicioPago> {
  const pedido = await deps.pedidos.repositorio.obtenerPorId(pedidoId);
  if (!pedido) return { ok: false, error: "no_existe" };
  if (pedido.medioPago !== "mercadopago" || pedido.estado !== "pendiente_pago" || !pedido.venceEn) {
    return { ok: false, error: "transicion_invalida" };
  }
  if (pedido.venceEn.getTime() <= deps.pedidos.reloj.ahora().getTime()) {
    return { ok: false, error: "vencido" };
  }

  const { urlPago } = await deps.pasarela.crearCobro({
    referenciaExterna: pedido.id,
    tokenSeguimiento: pedido.tokenSeguimiento,
    numero: pedido.numero,
    items: itemsDeCobro(pedido),
    comprador: { email: pedido.comprador.email, nombre: pedido.comprador.nombre },
    venceEn: pedido.venceEn,
  });
  return { ok: true, urlPago };
}

export type ResultadoNotificacion =
  | { resultado: "aprobado"; pedidoId: string }
  /** Pendiente, rechazado o devuelto: el pedido no cambia. */
  | { resultado: "ignorado"; estado: Exclude<EstadoPagoInformado, "aprobado"> }
  /** Aprobado por otro monto o moneda: no se da por pagado y queda para que Noah lo revise. */
  | { resultado: "monto_distinto"; pedidoId: string }
  | { resultado: "pago_inexistente" }
  | { resultado: "sin_pedido" }
  /** Otro proceso cambió el pedido al mismo tiempo: conviene que Mercado Pago reintente. */
  | { resultado: "reintentar" };

/**
 * Notificación de un pago (webhook). Consulta el pago a la API, nunca confía en el aviso,
 * y si está aprobado por el total registra el pago con `registrarPagoAprobado`, que es
 * idempotente y contempla los pagos que llegan con el pedido ya cancelado.
 */
export async function procesarNotificacionPago(
  deps: DependenciasPagos,
  pagoId: string,
): Promise<ResultadoNotificacion> {
  const pago = await deps.pasarela.consultarCobro(pagoId);
  if (!pago) return { resultado: "pago_inexistente" };
  if (pago.estado !== "aprobado") return { resultado: "ignorado", estado: pago.estado };

  const pedido = pago.referenciaExterna
    ? await deps.pedidos.repositorio.obtenerPorId(pago.referenciaExterna)
    : null;
  if (!pedido) return { resultado: "sin_pedido" };

  if (pago.monto !== pedido.total || pago.moneda !== MONEDA) {
    // Se marca una sola vez por pago: si Noah ya lo revisó, el mismo pago repetido no lo remarca.
    if (pedido.mercadoPagoPago !== pago.id) {
      const r = await deps.pedidos.repositorio.actualizar(pedido.id, pedido.estado, {
        requiereRevision: true,
        mercadoPagoPago: pago.id,
      });
      if (!r.ok) return { resultado: "reintentar" };
      await avisarNoah(deps.pedidos, r.pedido, "aviso_pago_revisar");
    }
    return { resultado: "monto_distinto", pedidoId: pedido.id };
  }

  const r = await registrarPagoAprobado(deps.pedidos, pedido.id, pago.id);
  if (r.ok) return { resultado: "aprobado", pedidoId: pedido.id };
  if (r.error === "conflicto") return { resultado: "reintentar" };
  // Un pago de Mercado Pago apuntando a una transferencia: no corresponde, no se toca.
  return { resultado: "sin_pedido" };
}
