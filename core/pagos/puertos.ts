import type { Centavos } from "../compartido/dinero";

/** Una línea de lo que se cobra. */
export interface ItemCobro {
  id: string;
  titulo: string;
  cantidad: number;
  precioUnitario: Centavos;
}

/**
 * Lo que necesita Mercado Pago para cobrar un pedido con Checkout Pro. Las URLs de retorno y
 * de notificación las arma la implementación, a partir de `tokenSeguimiento` y la URL pública.
 */
export interface PreferenciaPago {
  /** Id del pedido: vuelve en el pago como `external_reference`. */
  referenciaExterna: string;
  tokenSeguimiento: string;
  numero: number;
  items: ItemCobro[];
  comprador: { email: string; nombre: string };
  /** La preferencia deja de aceptar pagos cuando vence la reserva del pedido. */
  venceEn: Date;
}

/**
 * Estado de un pago, simplificado:
 * - aprobado: acreditado.
 * - pendiente: en proceso o autorizado sin acreditar.
 * - rechazado: rechazado o cancelado.
 * - devuelto: devuelto o con contracargo.
 */
export type EstadoPagoInformado = "aprobado" | "pendiente" | "rechazado" | "devuelto";

/** Un pago tal como lo informa la API de Mercado Pago (nunca el cuerpo del webhook). */
export interface PagoInformado {
  id: string;
  estado: EstadoPagoInformado;
  referenciaExterna: string | null;
  monto: Centavos;
  moneda: string;
}

export interface PasarelaMercadoPago {
  crearPreferencia(preferencia: PreferenciaPago): Promise<{ urlPago: string }>;
  /** null si el pago no existe. */
  consultarPago(id: string): Promise<PagoInformado | null>;
}
