import type { Formato } from "../catalogo/tipos";
import type { EmpresaEnvio } from "../envios/tipos";
import type { Centavos } from "../compartido/dinero";

export type MedioPago = "mercadopago" | "transferencia";

export type EstadoPedido =
  "pendiente_pago" | "en_revision" | "pagado" | "despachado" | "entregado" | "cancelado";

export interface Comprador {
  email: string;
  nombre: string;
  telefono: string | null;
}

export interface Direccion {
  calle: string;
  ciudad: string;
  provincia: string;
  codigoPostal: string;
}

export interface ItemPedido {
  productoId: string;
  /** Nombre y precio congelados al momento de la compra. */
  nombreProducto: string;
  formato: Formato;
  cantidad: number;
  precioUnitario: Centavos;
}

/** Pedido antes de guardarse: todavía sin id ni número. */
export interface NuevoPedido {
  usuarioId: string | null;
  comprador: Comprador;
  direccion: Direccion | null;
  items: ItemPedido[];
  subtotal: Centavos;
  costoEnvio: Centavos;
  total: Centavos;
  zonaEnvioId: string | null;
  /**
   * Empresa del envío: la que eligió el cliente (Noah la puede cambiar al despachar). Null si no
   * hay envío, o en pedidos viejos, que son de Andreani (ver `empresaDelPedido`).
   */
  empresaEnvio: EmpresaEnvio | null;
  medioPago: MedioPago;
  estado: EstadoPedido;
  /** Vencimiento de la reserva de stock. */
  venceEn: Date | null;
  tokenSeguimiento: string;
  creadoEn: Date;
}

export interface Pedido extends NuevoPedido {
  id: string;
  /** Correlativo; se muestra con el prefijo de la tienda (ver `numeroLegible`). */
  numero: number;
  comprobanteRuta: string | null;
  comprobanteSubidoEn: Date | null;
  recordatorioEnviadoEn: Date | null;
  /**
   * Link de pago (checkout_url) de la order de Mercado Pago. Se reusa mientras dure la reserva,
   * así un doble clic en "Pagar" no crea dos cobros del mismo pedido.
   */
  mercadoPagoPreferencia: string | null;
  /** Último pago de Mercado Pago aplicado o marcado para revisar. */
  mercadoPagoPago: string | null;
  numeroSeguimiento: string | null;
  requiereRevision: boolean;
  motivoCancelacion: string | null;
  /** Por qué se canceló: decide el texto del email al comprador. */
  causaCancelacion: CausaCancelacion | null;
  /** Motivo del último comprobante rechazado (va en el email "No pudimos confirmar tu pago"). */
  motivoRechazo: string | null;
  /** Cuántos comprobantes se rechazaron: cada rechazo y cada comprobante nuevo es otra ronda de emails. */
  rechazosComprobante: number;
  pagadoEn: Date | null;
  despachadoEn: Date | null;
  entregadoEn: Date | null;
  canceladoEn: Date | null;
}

/** Unidades de un producto que se descuentan (reserva) o se devuelven al stock. */
export interface MovimientoStock {
  productoId: string;
  cantidad: number;
}

/**
 * - `vencimiento`: venció la reserva sin pago (cron).
 * - `panel`: Noah lo canceló a mano.
 * Un comprobante rechazado no cancela: el pedido vuelve a pendiente de pago.
 */
export type CausaCancelacion = "vencimiento" | "panel";

/** Quién hizo un cambio en el pedido (auditoría del historial). */
export type Actor =
  | { tipo: "comprador" }
  | { tipo: "mercadopago" }
  | { tipo: "sistema" }
  | { tipo: "admin"; usuarioId: string; email: string };

export const COMPRADOR: Actor = { tipo: "comprador" };
export const MERCADO_PAGO: Actor = { tipo: "mercadopago" };
export const SISTEMA: Actor = { tipo: "sistema" };

/** Un cambio de estado del pedido: el historial que ve Noah en el panel. */
export interface EventoPedido {
  id: string;
  /** Null en la creación. Igual a `a` si no cambió el estado (pago de Mercado Pago revisado). */
  de: EstadoPedido | null;
  a: EstadoPedido;
  actor: Actor;
  /** Motivo de un rechazo o una cancelación; número de seguimiento al despachar. */
  detalle: string | null;
  /** Al rechazar: el comprobante rechazado (ruta en el bucket privado), que queda guardado. */
  comprobanteRuta: string | null;
  en: Date;
}
