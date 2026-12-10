import type { EstadoPedido } from "./tipos";

/**
 * Transiciones permitidas (sección 6 del diseño):
 *   Mercado Pago:   pendiente_pago → pagado
 *   Transferencia:  pendiente_pago → en_revision → pagado
 *                   en_revision → pendiente_pago (comprobante rechazado: puede subir otro)
 *   pagado → despachado → entregado; solo digitales: pagado → entregado
 *   Antes de pagado → cancelado. Un pago aprobado tardío puede reactivar un cancelado.
 */
const TRANSICIONES: Record<EstadoPedido, readonly EstadoPedido[]> = {
  pendiente_pago: ["pagado", "en_revision", "cancelado"],
  en_revision: ["pagado", "pendiente_pago", "cancelado"],
  pagado: ["despachado", "entregado"],
  despachado: ["entregado"],
  entregado: [],
  cancelado: ["pagado"],
};

export function puedeTransicionar(desde: EstadoPedido, hacia: EstadoPedido): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/** Estados en los que el pedido ya está pago. */
export function estaPago(estado: EstadoPedido): boolean {
  return estado === "pagado" || estado === "despachado" || estado === "entregado";
}
