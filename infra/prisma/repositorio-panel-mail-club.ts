import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  AdminMailClub,
  CambiosGuardados,
  DatosEdicion,
  EdicionGuardada,
  RepositorioPanelMailClub,
} from "@/core/catalogo/panel-mail-club";

const incluir = {
  edicionMailClub: true,
  formatoFisico: true,
  formatoDigital: {
    include: {
      archivos: {
        orderBy: { nombre: "asc" },
        include: { _count: { select: { descargas: true } } },
      },
    },
  },
  _count: { select: { itemsPedido: true } },
} satisfies Prisma.ProductoInclude;

type Fila = Prisma.ProductoGetPayload<{ include: typeof incluir }>;

const PAGADOS = ["pagado", "despachado", "entregado"] as const;

/** Ediciones del mail club: productos de tipo mail_club con su EdicionMailClub. */
export class RepositorioPanelMailClubPrisma implements RepositorioPanelMailClub {
  constructor(private readonly db: PrismaClient) {}

  private async vendidas(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const filas = await this.db.itemPedido.groupBy({
      by: ["productoId"],
      where: { productoId: { in: ids }, pedido: { estado: { in: [...PAGADOS] } } },
      _sum: { cantidad: true },
    });
    return new Map(filas.map((f) => [f.productoId, f._sum.cantidad ?? 0]));
  }

  private aEdicion(f: Fila, vendidas: Map<string, number>): EdicionGuardada {
    const e = f.edicionMailClub!;
    return {
      id: f.id,
      slug: f.slug,
      nombre: f.nombre,
      mes: e.mes,
      tematica: e.tematica,
      textoBanner: e.textoBanner,
      imagenBanner: e.imagenBanner,
      publicada: e.activa,
      visible: f.visible,
      precioPapel: f.formatoFisico?.precio ?? null,
      precioDigital: f.formatoDigital?.precio ?? null,
      archivosDigitales: f.formatoDigital?.archivos.length ?? 0,
      archivos: (f.formatoDigital?.archivos ?? []).map((a) => ({
        id: a.id,
        nombre: a.nombre,
        ruta: a.ruta,
        tamanioBytes: a.tamanioBytes,
        // Un archivo está en un pedido cuando tiene una descarga asignada.
        enPedidos: a._count.descargas,
      })),
      vendidas: vendidas.get(f.id) ?? 0,
      enPedidos: f._count.itemsPedido,
    };
  }

  async listar() {
    const filas = await this.db.producto.findMany({
      where: { tipo: "mail_club", edicionMailClub: { isNot: null } },
      include: incluir,
    });
    const vendidas = await this.vendidas(filas.map((f) => f.id));
    return filas.map((f) => this.aEdicion(f, vendidas));
  }

  async obtener(id: string) {
    const f = await this.db.producto.findFirst({
      where: { id, tipo: "mail_club", edicionMailClub: { isNot: null } },
      include: incluir,
    });
    return f ? this.aEdicion(f, await this.vendidas([f.id])) : null;
  }

  async crear(
    d: Omit<DatosEdicion, "rutaBanner" | "publicada"> & {
      nombre: string;
      slug: string;
      imagenBanner: string | null;
    },
  ) {
    const f = await this.db.producto.create({
      data: {
        slug: d.slug,
        nombre: d.nombre,
        tipo: "mail_club",
        visible: true,
        edicionMailClub: {
          create: {
            mes: d.mes,
            tematica: d.tematica,
            textoBanner: d.textoBanner,
            imagenBanner: d.imagenBanner,
            activa: false,
          },
        },
        formatoFisico:
          d.precioPapel !== null ? { create: { precio: d.precioPapel, stock: null } } : undefined,
        formatoDigital:
          d.precioDigital !== null ? { create: { precio: d.precioDigital } } : undefined,
      },
      include: incluir,
    });
    return this.aEdicion(f, new Map());
  }

  async actualizar(id: string, c: CambiosGuardados) {
    await this.db.$transaction(async (tx) => {
      await tx.edicionMailClub.update({
        where: { productoId: id },
        data: {
          mes: c.mes,
          tematica: c.tematica,
          textoBanner: c.textoBanner,
          imagenBanner: c.imagenBanner,
          activa: c.publicada,
        },
      });
      if (c.nombre !== undefined || c.slug !== undefined) {
        await tx.producto.update({ where: { id }, data: { nombre: c.nombre, slug: c.slug } });
      }
      if (c.precioPapel === null) await tx.formatoFisico.deleteMany({ where: { productoId: id } });
      if (typeof c.precioPapel === "number") {
        await tx.formatoFisico.upsert({
          where: { productoId: id },
          create: { productoId: id, precio: c.precioPapel, stock: null },
          update: { precio: c.precioPapel },
        });
      }
      // Quitar el digital borra sus archivos (cascade). Solo si la edición no tiene pedidos.
      if (c.precioDigital === null) {
        await tx.formatoDigital.deleteMany({ where: { productoId: id } });
      }
      if (typeof c.precioDigital === "number") {
        await tx.formatoDigital.upsert({
          where: { productoId: id },
          create: { productoId: id, precio: c.precioDigital },
          update: { precio: c.precioDigital },
        });
      }
    });
    return (await this.obtener(id))!;
  }

  async agregarArchivo(id: string, a: { nombre: string; ruta: string; tamanioBytes: number }) {
    const formato = await this.db.formatoDigital.findUniqueOrThrow({ where: { productoId: id } });
    await this.db.archivoDigital.create({
      data: {
        formatoDigitalId: formato.id,
        nombre: a.nombre,
        ruta: a.ruta,
        tamanioBytes: a.tamanioBytes,
      },
    });
  }

  async quitarArchivo(archivoId: string) {
    await this.db.archivoDigital.deleteMany({ where: { id: archivoId } });
  }

  async registrarCambio(c: { detalle: string; admin: AdminMailClub; en: Date }) {
    await this.db.cambioConfiguracion.create({
      data: {
        detalle: c.detalle.slice(0, 1000),
        usuarioId: c.admin.usuarioId,
        email: c.admin.email,
        creadoEn: c.en,
      },
    });
  }
}
