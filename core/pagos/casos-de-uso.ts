import {
  avisarNoah,
  registrarPagoAprobado,
  type DependenciasPedidos,
} from "../pedidos/casos-de-uso";
import { estaPago } from "../pedidos/estados";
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
 * Devuelve la URL a la que se redirige al cliente. Mientras la reserva siga viva reusa la order
 * ya creada: un doble clic en "Pagar" no abre dos cobros del mismo pedido.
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

  if (pedido.mercadoPagoPreferencia) return { ok: true, urlPago: pedido.mercadoPagoPreferencia };

  const { urlPago } = await deps.pasarela.crearCobro({
    referenciaExterna: pedido.id,
    tokenSeguimiento: pedido.tokenSeguimiento,
    numero: pedido.numero,
    items: itemsDeCobro(pedido),
    comprador: { email: pedido.comprador.email, nombre: pedido.comprador.nombre },
    venceEn: pedido.venceEn,
  });
  // Si otro clic guardó su link antes, se usa ese: la order de este llamado queda sin usar y vence.
  const guardado = await deps.pedidos.repositorio.guardarLinkPago(pedido.id, urlPago);
  if (guardado === null) return { ok: false, error: "transicion_invalida" };
  return { ok: true, urlPago: guardado };
}

export type ResultadoNotificacion =
  | { resultado: "aprobado"; pedidoId: string }
  /** Pendiente, rechazado o devuelto: el pedido no cambia. */
  | { resultado: "ignorado"; estado: Exclude<EstadoPagoInformado, "aprobado"> }
  /** Aprobado por otro monto o moneda: no se da por pagado y queda para que Noah lo revise. */
  | { resultado: "monto_distinto"; pedidoId: string }
  /**
   * Otro pago aprobado de un pedido que ya estaba pagado (cobro doble): queda registrado, el
   * estado no cambia y se avisa a Noah para que lo devuelva.
   */
  | { resultado: "pago_duplicado"; pedidoId: string }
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

  // Con el pedido ya pagado, cualquier otro pago es un cobro de más (sea cual sea el monto):
  // lo resuelve `registrarPagoAprobado`.
  if (!estaPago(pedido.estado) && (pago.monto !== pedido.total || pago.moneda !== MONEDA)) {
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
  if (r.ok && r.pagoDuplicado) return { resultado: "pago_duplicado", pedidoId: pedido.id };
  if (r.ok) return { resultado: "aprobado", pedidoId: pedido.id };
  if (r.error === "conflicto") return { resultado: "reintentar" };
  // Un pago de Mercado Pago apuntando a una transferencia: no corresponde, no se toca.
  return { resultado: "sin_pedido" };
}
