import type { ArchivoDigital, DescargaRegistrada } from "./tipos";

export interface RepositorioDescargas {
  /** Archivos cargados de esos productos. */
  archivosDeProductos(productoIds: readonly string[]): Promise<ArchivoDigital[]>;
  /** Crea las descargas del pedido que falten; las que ya existen quedan igual. */
  registrar(pedidoId: string, archivoIds: readonly string[]): Promise<void>;
  delPedido(pedidoId: string): Promise<DescargaRegistrada[]>;
}

/** Arma links firmados de descarga del bucket privado. */
export interface FirmadorDescargas {
  /** Link que vence a los `segundos` y baja el archivo con el nombre `nombreArchivo`. */
  urlDeDescarga(ruta: string, segundos: number, nombreArchivo: string): Promise<string>;
}
