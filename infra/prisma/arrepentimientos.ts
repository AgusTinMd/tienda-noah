import type {
  BuscadorPedidosArrepentimiento,
  NuevaSolicitud,
  RepositorioArrepentimientos,
} from "@/core/arrepentimiento/arrepentimiento";
import type {
  ActorPanel,
  EstadoArrepentimiento,
  RepositorioPanelArrepentimientos,
} from "@/core/arrepentimiento/panel";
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

  async marcarEnResumen(ids: readonly string[], en: Date) {
    await this.db.solicitudArrepentimiento.updateMany({
      where: { id: { in: [...ids] } },
      data: { avisoNoahEn: en },
    });
  }

  /** Las limitadas solo se marcan al salir en un resumen: la marca más nueva es el último. */
  async ultimoResumen() {
    const r = await this.db.solicitudArrepentimiento.aggregate({
      where: { limitada: true },
      _max: { avisoNoahEn: true },
    });
    return r._max.avisoNoahEn;
  }

  pendientesDeEnvio(creadasDesde: Date) {
    return this.db.solicitudArrepentimiento.findMany({
      where: {
        OR: [
          {
            limitada: false,
            creadaEn: { gte: creadasDesde },
            OR: [{ emailCompradorEn: null }, { avisoNoahEn: null }],
          },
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

const CON_PEDIDO = {
  pedido: { select: { id: true, numero: true, estado: true, creadoEn: true, entregadoEn: true } },
} as const;

/** Las solicitudes en el panel: lista, detalle, historial y cambio de estado. */
export class PanelArrepentimientosPrisma implements RepositorioPanelArrepentimientos {
  constructor(private readonly db: PrismaClient) {}

  async listar(c: { estado: EstadoArrepentimiento | null; desde: number; cantidad: number }) {
    const where = c.estado ? { estado: c.estado } : {};
    const [solicitudes, total] = await this.db.$transaction([
      this.db.solicitudArrepentimiento.findMany({
        where,
        include: CON_PEDIDO,
        orderBy: [{ creadaEn: "desc" }, { id: "desc" }],
        skip: c.desde,
        take: c.cantidad,
      }),
      this.db.solicitudArrepentimiento.count({ where }),
    ]);
    return { solicitudes, total };
  }

  porId(id: string) {
    return this.db.solicitudArrepentimiento.findUnique({ where: { id }, include: CON_PEDIDO });
  }

  async historial(id: string) {
    const filas = await this.db.eventoArrepentimiento.findMany({
      where: { solicitudId: id },
      orderBy: [{ creadoEn: "asc" }, { id: "asc" }],
    });
    return filas.map((e) => ({
      id: e.id,
      de: e.de,
      a: e.a,
      nota: e.nota,
      autor: e.actorEmail,
      en: e.creadoEn,
    }));
  }

  async cambiarEstado(
    id: string,
    c: {
      de: EstadoArrepentimiento;
      a: EstadoArrepentimiento;
      nota: string | null;
      actor: ActorPanel;
      en: Date;
    },
  ) {
    await this.db.$transaction([
      this.db.solicitudArrepentimiento.update({
        where: { id },
        data: { estado: c.a, nota: c.nota, actualizadaEn: c.en },
      }),
      this.db.eventoArrepentimiento.create({
        data: {
          solicitudId: id,
          de: c.de,
          a: c.a,
          nota: c.nota,
          actorUsuarioId: c.actor.usuarioId,
          actorEmail: c.actor.email,
          creadoEn: c.en,
        },
      }),
    ]);
  }
}
