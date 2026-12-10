import { estaPago } from "../pedidos/estados";
import type { Pedido } from "../pedidos/tipos";
import type { TipoEmailPedido } from "./tipos";

export const EMAILS = {
  /** Intentos antes de dar un email por perdido (el cron reintenta cada 15 minutos). */
  maxIntentos: 5,
  /** Un reclamo más viejo que esto se da por abandonado (el proceso que mandaba se cortó). */
  reclamoMs: 10 * 60 * 1000,
  /** Cuántos pendientes reintenta cada corrida del cron. */
  porCorrida: 50,
} as const;

/**
 * Si el email todavía tiene sentido con el estado actual del pedido. Se chequea justo antes de
 * mandarlo, porque un reintento puede salir más tarde: por ejemplo, no se recuerda una
 * transferencia que ya tiene comprobante ni se manda "recibimos tu pedido" si ya se pagó.
 */
export function emailCorresponde(tipo: TipoEmailPedido, pedido: Pedido): boolean {
  switch (tipo) {
    case "pago_no_confirmado":
      return (
        pedido.estado === "pendiente_pago" &&
        pedido.medioPago === "transferencia" &&
        pedido.rechazosComprobante > 0
      );
    case "pedido_recibido":
      return pedido.estado === "pendiente_pago";
    case "recordatorio_transferencia":
      return pedido.estado === "pendiente_pago" && pedido.medioPago === "transferencia";
    case "comprobante_recibido":
      return pedido.estado === "en_revision" || estaPago(pedido.estado);
    case "pago_confirmado":
      return estaPago(pedido.estado);
    case "pedido_cancelado":
      return pedido.estado === "cancelado";
    case "pedido_despachado":
      return (
        (pedido.estado === "despachado" || pedido.estado === "entregado") &&
        pedido.numeroSeguimiento !== null
      );
  }
}

/**
 * Ronda del email para el pedido tal como está: los de comprobante se repiten una vez por cada
 * comprobante rechazado; el resto sale una sola vez (ronda 0).
 */
export function rondaDelEmail(tipo: TipoEmailPedido, pedido: Pedido): number {
  return tipo === "comprobante_recibido" || tipo === "pago_no_confirmado"
    ? pedido.rechazosComprobante
    : 0;
}
