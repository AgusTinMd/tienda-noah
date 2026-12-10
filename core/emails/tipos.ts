import type { Formato } from "../catalogo/tipos";
import type { Centavos } from "../compartido/dinero";
import type { DatosBancarios } from "../pagos/puertos";
import type { MedioPago } from "../pedidos/tipos";

/** Emails al comprador sobre su pedido. Cada uno sale como mucho una vez por pedido. */
export type TipoEmailPedido =
  | "pedido_recibido"
  | "comprobante_recibido"
  | "recordatorio_transferencia"
  | "pago_confirmado"
  | "pedido_cancelado"
  | "pedido_despachado";

/** Un email listo para mandar. Lo usan también los emails de cuenta (contraseña, verificación). */
export interface EmailSaliente {
  para: string;
  asunto: string;
  html: string;
  texto: string;
  /** Si se manda dos veces con la misma clave, el proveedor lo entrega una sola vez. */
  claveIdempotencia?: string;
}

export type ResultadoEnvio =
  | { ok: true }
  /** `definitivo`: reintentar no sirve (dirección inválida, remitente sin verificar...). */
  | { ok: false; definitivo: boolean; error: string };

/** Lo que reciben las plantillas: datos ya listos para mostrar, sin ids ni datos internos. */
export interface DatosEmailPedido {
  /** Nombre de la tienda. */
  tienda: string;
  /** "NS-0012". */
  numero: string;
  /** Nombre del comprador. */
  nombre: string;
  /** Link al pedido (/pedido/<token>): seguimiento, pago, comprobante y descargas. */
  linkPedido: string;
  medioPago: MedioPago;
  items: { nombre: string; formato: Formato; cantidad: number; subtotal: Centavos }[];
  subtotal: Centavos;
  costoEnvio: Centavos;
  total: Centavos;
  /** Hasta cuándo se guarda la reserva, si todavía no se pagó. */
  venceEn: Date | null;
  /** Alias, CBU y titular: solo en los emails de una transferencia pendiente. */
  transferencia: DatosBancarios | null;
  tieneDigitales: boolean;
  tieneFisicos: boolean;
  /** Número de seguimiento del envío, cuando se despacha. */
  numeroSeguimiento: string | null;
}

export interface ContenidoEmail {
  asunto: string;
  html: string;
  /** Versión en texto plano (la usan algunos clientes de correo y los filtros de spam). */
  texto: string;
}

/** Una plantilla por tipo de email. Viven en emails/plantillas.ts. */
export type PlantillasEmailPedido = Record<
  TipoEmailPedido,
  (datos: DatosEmailPedido) => ContenidoEmail
>;

/** Un email de la cola, reclamado para mandarse. */
export interface EmailEnCola {
  id: string;
  pedidoId: string;
  tipo: TipoEmailPedido;
  intentos: number;
}
