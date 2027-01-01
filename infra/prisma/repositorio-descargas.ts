import type { PrismaClient } from "@/generated/prisma/client";
import type { RepositorioDescargas } from "@/core/descargas/puertos";
import type { ArchivoDigital } from "@/core/descargas/tipos";

const conProducto = { formatoDigital: { select: { productoId: true } } } as const;

function aArchivo(fila: {
  id: string;
  nombre: string;
  ruta: string;
  formatoDigital: { productoId: string };
}): ArchivoDigital {
  return {
    id: fila.id,
    productoId: fila.formatoDigital.productoId,
    nombre: fila.nombre,
    ruta: fila.ruta,
  };
}

export class RepositorioDescargasPrisma implements RepositorioDescargas {
  constructor(private readonly db: PrismaClient) {}

  async archivosDeProductos(productoIds: readonly string[]): Promise<ArchivoDigital[]> {
    const filas = await this.db.archivoDigital.findMany({
      where: { formatoDigital: { productoId: { in: [...productoIds] } } },
      include: conProducto,
      orderBy: { nombre: "asc" },
    });
    return filas.map(aArchivo);
  }

  async registrar(pedidoId: string, archivoIds: readonly string[]): Promise<void> {
    if (!archivoIds.length) return;
    await this.db.descarga.createMany({
      data: archivoIds.map((archivoDigitalId) => ({ pedidoId, archivoDigitalId })),
      skipDuplicates: true,
    });
  }

  async delPedido(pedidoId: string) {
    const filas = await this.db.descarga.findMany({
      where: { pedidoId },
      include: { archivoDigital: { include: conProducto } },
    });
    return filas.map((f) => ({
      id: f.id,
      archivo: aArchivo(f.archivoDigital),
      cantidad: f.cantidadDescargas,
      primeraDescargaEn: f.primeraDescargaEn,
    }));
  }

  async paraBajar(descargaId: string) {
    const f = await this.db.descarga.findUnique({
      where: { id: descargaId },
      include: {
        archivoDigital: { include: conProducto },
        pedido: { select: { tokenSeguimiento: true, estado: true } },
      },
    });
    return f
      ? {
          archivo: aArchivo(f.archivoDigital),
          tokenPedido: f.pedido.tokenSeguimiento,
          estadoPedido: f.pedido.estado,
        }
      : null;
  }

  /**
   * Dos escrituras atómicas: la suma no pierde clics simultáneos y la fecha solo se pone si no
   * había una (si dos clics llegan a la vez, queda la de uno de ellos).
   */
  async registrarBajada(descargaId: string, en: Date) {
    await this.db.$transaction([
      this.db.descarga.update({
        where: { id: descargaId },
        data: { cantidadDescargas: { increment: 1 } },
      }),
      this.db.descarga.updateMany({
        where: { id: descargaId, primeraDescargaEn: null },
        data: { primeraDescargaEn: en },
      }),
    ]);
  }
}
