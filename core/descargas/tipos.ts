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
}

/** Link que ve el cliente en el pedido. */
export interface LinkDescarga {
  /** Nombre del producto comprado. */
  producto: string;
  /** Nombre del archivo. */
  archivo: string;
  /** Link firmado: baja el archivo directo de Storage. */
  url: string;
  /** Cuándo deja de andar el link. */
  venceEn: Date;
}

export interface DescargasDelPedido {
  descargas: LinkDescarga[];
  /** Pagó un producto digital que no tiene archivo cargado: Noah tiene que mandarlo a mano. */
  descargaPendiente: boolean;
}
