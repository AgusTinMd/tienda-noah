import type {
  BuscadorPedidosArrepentimiento,
  NuevaSolicitud,
  RepositorioArrepentimientos,
} from "@/core/arrepentimiento/arrepentimiento";
import type { PrismaClient } from "@/generated/prisma/client";

/** Solicitudes del botón de arrepentimiento (tabla solicitudes_arrepentimiento). */
export class ArrepentimientosPrisma implements RepositorioArrepentimientos {
  constructor(private readonly db: PrismaClient) {}

  async crear(datos: NuevaSolicitud) {
    try {
      return await this.db.solicitudArrepentimiento.create({ data: datos });
    } catch (error) {
      // P2002: ya existe una solicitud con ese código.
      if ((error as { code?: string }).code === "P2002") return null;
      throw error;
    }
  }

  async marcarEmailComprador(id: string, en: Date) {
    await this.db.solicitudArrepentimiento.update({
      where: { id },
      data: { emailCompradorEn: en },
    });
  }

  async marcarAvisoNoah(id: string, en: Date) {
    await this.db.solicitudArrepentimiento.update({ where: { id }, data: { avisoNoahEn: en } });
  }

  pendientesDeEnvio(creadasDesde: Date) {
    return this.db.solicitudArrepentimiento.findMany({
      where: {
        creadaEn: { gte: creadasDesde },
        OR: [
          { limitada: false, OR: [{ emailCompradorEn: null }, { avisoNoahEn: null }] },
          { limitada: true, avisoNoahEn: null },
        ],
      },
      orderBy: { creadaEn: "asc" },
    });
  }
}

/** El pedido con ese número y ese email (el email se guarda en minúsculas). */
export class PedidosParaArrepentimientoPrisma implements BuscadorPedidosArrepentimiento {
  constructor(private readonly db: PrismaClient) {}

  porNumeroYEmail(numero: number, email: string) {
    return this.db.pedido.findFirst({
      where: { numero, emailComprador: { equals: email, mode: "insensitive" } },
      select: { id: true, numero: true, estado: true, creadoEn: true, entregadoEn: true },
    });
  }
}
