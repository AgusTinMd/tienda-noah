import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  AdminResenas,
  ComprasParaResenar,
  EstadoResena,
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
  nombre: f.nombre,
  estado: f.estado,
  creadoEn: f.creadoEn,
  motivoRechazo: f.motivoRechazo,
  moderadoEn: f.moderadoEn,
});

const PRODUCTO = { select: { id: true, nombre: true, slug: true } } as const;

/** Reseñas (tabla resenas). La moderación se registra en cambios_configuracion. */
export class RepositorioResenasPrisma implements RepositorioResenas {
  constructor(private readonly db: PrismaClient) {}

  producto(id: string) {
    return this.db.producto.findUnique({ where: { id }, ...PRODUCTO });
  }

  async usuario(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u ? { id: u.id, email: u.email, emailVerificado: u.emailVerified !== null } : null;
  }

  async dePersona(usuarioId: string, productoId: string) {
    const f = await this.db.resena.findUnique({
      where: { usuarioId_productoId: { usuarioId, productoId } },
    });
    return f ? aResena(f) : null;
  }

  async porId(id: string) {
    const f = await this.db.resena.findUnique({ where: { id } });
    return f ? aResena(f) : null;
  }

  /** Upsert por persona y producto: reemplazarla la vuelve a dejar pendiente. */
  async guardar(d: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn">) {
    const datos = {
      pedidoId: d.pedidoId,
      puntaje: d.puntaje,
      texto: d.texto,
      nombre: d.nombre,
      creadoEn: d.creadoEn,
      estado: "pendiente" as const,
      motivoRechazo: null,
      moderadoEn: null,
      moderador: null,
    };
    const f = await this.db.resena.upsert({
      where: { usuarioId_productoId: { usuarioId: d.usuarioId, productoId: d.productoId } },
      create: { ...datos, usuarioId: d.usuarioId, productoId: d.productoId },
      update: datos,
    });
    return aResena(f);
  }

  async moderar(
    id: string,
    c: {
      estado: EstadoResena;
      motivoRechazo: string | null;
      moderadoEn: Date;
      moderador: string;
    },
  ) {
    return aResena(await this.db.resena.update({ where: { id }, data: c }));
  }

  async listar(filtro: { estado?: EstadoResena }) {
    const filas = await this.db.resena.findMany({
      where: filtro.estado ? { estado: filtro.estado } : {},
      include: { producto: PRODUCTO, usuario: { select: { email: true } } },
      orderBy: { creadoEn: "desc" },
      take: 500,
    });
    return filas.map((f) => ({ ...aResena(f), producto: f.producto, email: f.usuario.email }));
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

/**
 * Pedidos de la persona con el producto: los de su cuenta y, con el email confirmado, los de
 * invitado con ese email.
 */
export class ComprasParaResenarPrisma implements ComprasParaResenar {
  constructor(private readonly db: PrismaClient) {}

  async deUsuario(
    usuario: { id: string; email: string; emailVerificado: boolean },
    productoId: string,
  ) {
    const filas = await this.db.pedido.findMany({
      where: {
        items: { some: { productoId } },
        OR: [
          { usuarioId: usuario.id },
          ...(usuario.emailVerificado
            ? [
                {
                  usuarioId: null,
                  emailComprador: { equals: usuario.email, mode: "insensitive" as const },
                },
              ]
            : []),
        ],
      },
      select: {
        id: true,
        estado: true,
        items: { where: { productoId }, select: { formato: true } },
      },
    });
    return filas.map((f) => ({
      pedidoId: f.id,
      estado: f.estado,
      formatos: f.items.map((i) => i.formato),
    }));
  }
}
