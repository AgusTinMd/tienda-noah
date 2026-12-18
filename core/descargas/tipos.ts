/** Archivo de un producto digital, guardado en el bucket privado. */
export interface ArchivoDigital {
  id: string;
  productoId: string;
  /** Nombre con el que se descarga, p. ej. "print-arbol.png". */
  nombre: string;
  /** Ruta en el bucket privado (digitales/<productoId>/...). */
  ruta: string;
}

/** Derecho de un pedido pago a descargar un archivo (modelo Descarga). */
export interface DescargaRegistrada {
  id: string;
  archivo: ArchivoDigital;
  /** Veces que se bajó (cada clic en el link). */
  cantidad: number;
  /**
   * Cuándo se bajó por primera vez; null si nunca. Un archivo digital descargado no tiene
   * derecho de arrepentimiento (art. 1116 CCyC).
   */
  primeraDescargaEn: Date | null;
}

/** Una descarga en el detalle del pedido del panel. */
export interface DescargaPanel {
  producto: string;
  archivo: string;
  cantidad: number;
  primeraDescargaEn: Date | null;
}

/** Link que ve el cliente en el pedido. */
export interface LinkDescarga {
  /** Nombre del producto comprado. */
  producto: string;
  /** Nombre del archivo. */
  archivo: string;
  /**
   * Link de la tienda (/api/descargas/...): registra la descarga y redirige al archivo. Pasado
   * `venceEn` lleva a la página del pedido, que da links nuevos.
   */
  url: string;
  /** Cuándo deja de andar el link. */
  venceEn: Date;
}

export interface DescargasDelPedido {
  descargas: LinkDescarga[];
  /** Pagó un producto digital que no tiene archivo cargado: Noah tiene que mandarlo a mano. */
  descargaPendiente: boolean;
}
