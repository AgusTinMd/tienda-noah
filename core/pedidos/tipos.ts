import type { Formato } from "../catalogo/tipos";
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
  mercadoPagoPago: string | null;
  numeroSeguimiento: string | null;
  requiereRevision: boolean;
  motivoCancelacion: string | null;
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
