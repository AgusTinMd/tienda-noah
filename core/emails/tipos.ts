import type { Formato } from "../catalogo/tipos";
import type { Centavos } from "../compartido/dinero";
import type { DatosBancarios } from "../pagos/puertos";
import type { CausaCancelacion, MedioPago } from "../pedidos/tipos";

/** Emails al comprador sobre su pedido. Cada uno sale como mucho una vez por pedido. */
export type TipoEmailPedido =
  | "pedido_recibido"
  | "comprobante_recibido"
  /** Noah rechazó el comprobante: el comprador puede subir otro dentro del plazo. */
  | "pago_no_confirmado"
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
  /** Cabeceras extra del email (p. ej. List-Unsubscribe para la baja del newsletter). */
  cabeceras?: Record<string, string>;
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
  /** Nombre de la empresa del envío ("Andreani", "Correo Argentino"); null si no hay envío. */
  empresaEnvio: string | null;
  /** Link de seguimiento en la página de la empresa, si se conoce el formato. */
  urlSeguimiento: string | null;
  /**
   * Por qué se canceló, solo en un pedido cancelado. `motivo` es el texto que escribió Noah al
   * cancelar desde el panel; null si venció la reserva.
   */
  cancelacion: { causa: CausaCancelacion; motivo: string | null } | null;
  /** Por qué Noah rechazó el comprobante: solo en el email "pago_no_confirmado". */
  motivoRechazo: string | null;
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
/**
 * Qué email es: pedido, tipo y ronda. La ronda separa los emails que se pueden repetir en un
 * mismo pedido: cada comprobante rechazado abre una ronda nueva de "comprobante recibido" y
 * "pago no confirmado" (ver `rondaDelEmail`). El resto va siempre en la ronda 0.
 */
/**
 * Avisos a Noah (la dueña), no al comprador. Van por la misma cola, con el pedido que los generó.
 * - aviso_pedido_pagado: entró un pago (Mercado Pago o transferencia confirmada).
 * - aviso_comprobante: un comprador subió el comprobante (uno por comprobante).
 * - aviso_pago_revisar: un pago de Mercado Pago quedó para revisar.
 * - aviso_stock_bajo: el pedido hizo que algún producto llegara al umbral de stock bajo.
 */
export type TipoAviso =
  "aviso_pedido_pagado" | "aviso_comprobante" | "aviso_pago_revisar" | "aviso_stock_bajo";

export const TIPOS_AVISO: readonly TipoAviso[] = [
  "aviso_pedido_pagado",
  "aviso_comprobante",
  "aviso_pago_revisar",
  "aviso_stock_bajo",
];

export const esAviso = (tipo: TipoEmailPedido | TipoAviso): tipo is TipoAviso =>
  (TIPOS_AVISO as readonly string[]).includes(tipo);

/** Cómo se nombra cada email en el panel (por ejemplo, en los que no se pudieron mandar). */
export const NOMBRES_EMAIL: Readonly<Record<TipoEmailPedido | TipoAviso, string>> = {
  pedido_recibido: "Pedido recibido, al comprador",
  comprobante_recibido: "Comprobante recibido, al comprador",
  pago_no_confirmado: "Comprobante rechazado, al comprador",
  recordatorio_transferencia: "Recordatorio de transferencia, al comprador",
  pago_confirmado: "Pago confirmado, al comprador",
  pedido_cancelado: "Pedido cancelado, al comprador",
  pedido_despachado: "Pedido despachado, al comprador",
  aviso_pedido_pagado: "Aviso de pedido pagado, a la tienda",
  aviso_comprobante: "Aviso de comprobante, a la tienda",
  aviso_pago_revisar: "Aviso de pago para revisar, a la tienda",
  aviso_stock_bajo: "Aviso de stock bajo, a la tienda",
};

/** Lo que llega a las plantillas de avisos. Sin datos de pago (ni tarjeta ni comprobante). */
export interface DatosAviso {
  tienda: string;
  /** "NS-0012". */
  numero: string;
  /** Link al pedido en el panel. */
  linkPanel: string;
  /** Nombre del comprador. */
  comprador: string;
  total: Centavos;
  medioPago: MedioPago;
  items: { nombre: string; formato: Formato; cantidad: number }[];
  /** Solo en aviso_stock_bajo: los productos del pedido que quedaron en el umbral o menos. */
  stockBajo: { nombre: string; stock: number }[];
}

export type PlantillasAvisos = Record<TipoAviso, (datos: DatosAviso) => ContenidoEmail>;

export interface ClaveEmail {
  pedidoId: string;
  tipo: TipoEmailPedido | TipoAviso;
  ronda: number;
}

export interface EmailEnCola extends ClaveEmail {
  id: string;
  intentos: number;
}
