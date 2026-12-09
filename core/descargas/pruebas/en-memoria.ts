import type { FirmadorDescargas, RepositorioDescargas } from "../puertos";
import type { ArchivoDigital, DescargaRegistrada } from "../tipos";

/** Doble de prueba: archivos y descargas en memoria. */
export class RepositorioDescargasEnMemoria implements RepositorioDescargas {
  private descargas: { id: string; pedidoId: string; archivoId: string }[] = [];

  constructor(public archivos: ArchivoDigital[] = []) {}

  async archivosDeProductos(productoIds: readonly string[]) {
    return this.archivos.filter((a) => productoIds.includes(a.productoId));
  }

  async registrar(pedidoId: string, archivoIds: readonly string[]) {
    for (const archivoId of archivoIds) {
      const existe = this.descargas.some(
        (d) => d.pedidoId === pedidoId && d.archivoId === archivoId,
      );
      if (!existe)
        this.descargas.push({ id: `d${this.descargas.length + 1}`, pedidoId, archivoId });
    }
  }

  async delPedido(pedidoId: string): Promise<DescargaRegistrada[]> {
    return this.descargas
      .filter((d) => d.pedidoId === pedidoId)
      .map((d) => ({ id: d.id, archivo: this.archivos.find((a) => a.id === d.archivoId)! }));
  }

  /** Ids de los archivos con descarga registrada para el pedido, ordenados. */
  registradas(pedidoId: string): string[] {
    return this.descargas
      .filter((d) => d.pedidoId === pedidoId)
      .map((d) => d.archivoId)
      .sort();
  }
}

export class FirmadorFalso implements FirmadorDescargas {
  firmados: string[] = [];

  async urlDeDescarga(ruta: string, segundos: number, nombreArchivo: string) {
    this.firmados.push(ruta);
    return `https://firmado/${ruta}?s=${segundos}&d=${nombreArchivo}`;
  }
}
