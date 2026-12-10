import type { Centavos } from "../compartido/dinero";

/** Una línea de lo que se cobra. */
export interface ItemCobro {
  id: string;
  titulo: string;
  cantidad: number;
  precioUnitario: Centavos;
}

/**
 * Lo que necesita Mercado Pago para cobrar un pedido con Checkout Pro. Las URLs de retorno las
 * arma la implementación, a partir de `tokenSeguimiento` y la URL pública.
 */
export interface SolicitudCobro {
  /** Id del pedido: vuelve en el pago como `external_reference`. */
  referenciaExterna: string;
  tokenSeguimiento: string;
  numero: number;
  items: ItemCobro[];
  comprador: { email: string; nombre: string };
  /** El cobro deja de aceptar pagos cuando vence la reserva del pedido. */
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

/**
 * Un cobro tal como lo informa la API de Mercado Pago (nunca el cuerpo del webhook).
 * Con la API de Orders, `id` es el id de la order.
 */
export interface PagoInformado {
  id: string;
  estado: EstadoPagoInformado;
  referenciaExterna: string | null;
  monto: Centavos;
  moneda: string;
}

export interface PasarelaMercadoPago {
  crearCobro(cobro: SolicitudCobro): Promise<{ urlPago: string }>;
  /** null si el cobro no existe. */
  consultarCobro(id: string): Promise<PagoInformado | null>;
}

// ─────────────────────────────── Transferencia ───────────────────────────────

/** Datos de la cuenta de la tienda para recibir transferencias (ConfigTienda). */
export interface DatosBancarios {
  alias: string;
  cbu: string;
  titular: string;
  /** Opcional: ayuda al comprador a encontrar la cuenta. Vacío o ausente si no se cargó. */
  banco?: string;
}

export interface ConfiguracionTransferencia {
  datosBancarios(): Promise<DatosBancarios>;
}

/**
 * Carpeta de comprobantes del bucket privado. El navegador sube directo al almacenamiento con
 * una URL firmada que arma el servidor; después el servidor lee el archivo para validarlo.
 */
export interface AlmacenComprobantes {
  /** URL firmada para subir un archivo nuevo a esa ruta (sin pisar uno existente). */
  urlDeSubida(ruta: string): Promise<string>;
  /** Tamaño y primeros `cantidad` bytes del archivo; null si no existe. */
  leerInicio(
    ruta: string,
    cantidad: number,
  ): Promise<{ tamanioBytes: number; inicio: Uint8Array } | null>;
  borrar(ruta: string): Promise<void>;
  /** Link firmado de lectura que vence a los `segundos`. */
  urlDeLectura(ruta: string, segundos: number): Promise<string>;
}
