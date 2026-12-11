import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  AdminResenas,
  EstadoResena,
  PedidoParaResenar,
  RepositorioResenas,
  Resena,
} from "@/core/resenas/resenas";

type Fila = Prisma.ResenaGetPayload<object>;

const aResena = (f: Fila): Resena => ({
  id: f.id,
  productoId: f.productoId,
  usuarioId: f.usuarioId,
  pedidoId: f.pedidoId,
  puntaje: f.puntaje,
  texto: f.texto,
  autor: f.autor,
  estado: f.estado,
  creadaEn: f.creadoEn,
  motivoRechazo: f.motivoRechazo,
  moderadoEn: f.moderadoEn,
  moderador: f.moderador,
});

/** Lo que hace falta de un pedido para reseñar (ver PedidoParaResenar). */
export const SELECCION_PEDIDO_PARA_RESENAR = {
  id: true,
  numero: true,
  tokenSeguimiento: true,
  usuarioId: true,
  emailComprador: true,
  estado: true,
  items: { select: { productoId: true, nombreProducto: true, formato: true } },
} as const satisfies Prisma.PedidoSelect;

export const aPedidoParaResenar = (
  p: Prisma.PedidoGetPayload<{ select: typeof SELECCION_PEDIDO_PARA_RESENAR }>,
): PedidoParaResenar => ({
  id: p.id,
  numero: p.numero,
  token: p.tokenSeguimiento,
  usuarioId: p.usuarioId,
  emailComprador: p.emailComprador,
  estado: p.estado,
  items: p.items.map((i) => ({
    productoId: i.productoId,
    nombre: i.nombreProducto,
    formato: i.formato,
  })),
});

/** Reseñas (tabla resenas). La moderación se registra en cambios_configuracion. */
export class RepositorioResenasPrisma implements RepositorioResenas {
  constructor(private readonly db: PrismaClient) {}

  producto(id: string) {
    return this.db.producto.findUnique({
      where: { id },
      select: { id: true, nombre: true, slug: true },
    });
  }

  async usuario(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u
      ? {
          id: u.id,
          email: u.email,
          nombre: u.name ?? "",
          emailVerificado: u.emailVerified !== null,
        }
      : null;
  }

  async pedidoPorToken(token: string) {
    const p = await this.db.pedido.findUnique({
      where: { tokenSeguimiento: token },
      select: SELECCION_PEDIDO_PARA_RESENAR,
    });
    return p ? aPedidoParaResenar(p) : null;
  }

  async dePersona(usuarioId: string, productoId: string) {
    const f = await this.db.resena.findUnique({
      where: { usuarioId_productoId: { usuarioId, productoId } },
    });
    return f ? aResena(f) : null;
  }

  async delUsuario(usuarioId: string) {
    return (await this.db.resena.findMany({ where: { usuarioId } })).map(aResena);
  }

  async porId(id: string) {
    const f = await this.db.resena.findUnique({ where: { id } });
    return f ? aResena(f) : null;
  }

  async crear(d: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn" | "moderador">) {
    try {
      const f = await this.db.resena.create({
        data: {
          productoId: d.productoId,
          usuarioId: d.usuarioId,
          pedidoId: d.pedidoId,
          puntaje: d.puntaje,
          texto: d.texto,
          autor: d.autor,
          creadoEn: d.creadaEn,
        },
      });
      return aResena(f);
    } catch (error) {
      // P2002: ya tiene una de ese producto (dos envíos a la vez).
      if ((error as { code?: string }).code === "P2002") return null;
      throw error;
    }
  }

  async moderar(
    id: string,
    c: Pick<Resena, "estado" | "motivoRechazo" | "moderadoEn" | "moderador">,
  ) {
    await this.db.resena.update({ where: { id }, data: c });
  }

  async listar(filtro: { estado?: EstadoResena }) {
    const filas = await this.db.resena.findMany({
      where: filtro.estado ? { estado: filtro.estado } : {},
      include: {
        producto: { select: { nombre: true, slug: true } },
        usuario: { select: { email: true } },
        pedido: { select: { numero: true } },
      },
      orderBy: { creadoEn: "desc" },
      take: 500,
    });
    return filas.map((f) => ({
      ...aResena(f),
      producto: f.producto,
      email: f.usuario.email,
      pedidoNumero: f.pedido.numero,
    }));
  }

  async aprobadas(productoId: string) {
    const filas = await this.db.resena.findMany({
      where: { productoId, estado: "aprobada" },
      orderBy: { creadoEn: "desc" },
    });
    return filas.map(aResena);
  }

  async registrarCambio(c: { detalle: string; admin: AdminResenas; en: Date }) {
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
