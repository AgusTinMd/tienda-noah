import type { EstadoPedido } from "../pedidos/tipos";
import type { ArchivoDigital, DescargaRegistrada } from "./tipos";

export interface RepositorioDescargas {
  /** Archivos cargados de esos productos. */
  archivosDeProductos(productoIds: readonly string[]): Promise<ArchivoDigital[]>;
  /** Crea las descargas del pedido que falten; las que ya existen quedan igual. */
  registrar(pedidoId: string, archivoIds: readonly string[]): Promise<void>;
  delPedido(pedidoId: string): Promise<DescargaRegistrada[]>;
  /** El archivo de la descarga, con el token y el estado de su pedido; null si no existe. */
  paraBajar(
    descargaId: string,
  ): Promise<{ archivo: ArchivoDigital; tokenPedido: string; estadoPedido: EstadoPedido } | null>;
  /** Suma una bajada y, si es la primera, guarda la fecha. En una sola escritura. */
  registrarBajada(descargaId: string, en: Date): Promise<void>;
}

/** Arma links firmados de descarga del bucket privado. */
export interface FirmadorDescargas {
  /** Link que vence a los `segundos` y baja el archivo con el nombre `nombreArchivo`. */
  urlDeDescarga(ruta: string, segundos: number, nombreArchivo: string): Promise<string>;
}
