import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  ArchivoDigitalAdmin,
  CambioCatalogo,
  CambiosProducto,
  CategoriaAdmin,
  DatosCategoria,
  DatosNuevoProducto,
  ImagenAdmin,
  ProductoAdmin,
  RepositorioPanelCatalogo,
} from "@/core/catalogo/panel-tipos";

const incluir = {
  imagenes: { orderBy: [{ orden: "asc" }, { id: "asc" }] },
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

const aImagen = (i: { id: string; ruta: string; alt: string; orden: number }): ImagenAdmin => ({
  id: i.id,
  ruta: i.ruta,
  alt: i.alt,
  orden: i.orden,
});

function aArchivo(
  a: Fila["formatoDigital"] extends infer F
    ? F extends { archivos: (infer A)[] }
      ? A
      : never
    : never,
): ArchivoDigitalAdmin {
  return {
    id: a.id,
    nombre: a.nombre,
    ruta: a.ruta,
    tamanioBytes: a.tamanioBytes,
    enPedidos: a._count.descargas,
  };
}

function aProductoAdmin(f: Fila): ProductoAdmin {
  return {
    id: f.id,
    slug: f.slug,
    nombre: f.nombre,
    descripcion: f.descripcion,
    categoriaId: f.categoriaId,
    visible: f.visible,
    destacado: f.destacado,
    orden: f.orden,
    tipo: f.tipo,
    archivadoEn: f.archivadoEn,
    imagenes: f.imagenes.map(aImagen),
    fisico: f.formatoFisico
      ? { precio: f.formatoFisico.precio, stock: f.formatoFisico.stock }
      : null,
    digital: f.formatoDigital
      ? { precio: f.formatoDigital.precio, archivos: f.formatoDigital.archivos.map(aArchivo) }
      : null,
    enPedidos: f._count.itemsPedido,
    creadoEn: f.creadoEn,
  };
}

/** Repositorio del panel de catálogo con Prisma. */
export class RepositorioPanelCatalogoPrisma implements RepositorioPanelCatalogo {
  constructor(private readonly db: PrismaClient) {}

  async listarProductos() {
    const filas = await this.db.producto.findMany({
      where: { tipo: "normal" },
      include: incluir,
      orderBy: [{ orden: "asc" }, { creadoEn: "asc" }],
    });
    return filas.map(aProductoAdmin);
  }

  async obtenerProducto(id: string) {
    const f = await this.db.producto.findUnique({ where: { id }, include: incluir });
    return f ? aProductoAdmin(f) : null;
  }

  async slugDeProductoEnUso(slug: string, exceptoId?: string) {
    const f = await this.db.producto.findUnique({ where: { slug }, select: { id: true } });
    return !!f && f.id !== exceptoId;
  }

  async crearProducto(d: DatosNuevoProducto) {
    const f = await this.db.producto.create({
      data: {
        slug: d.slug,
        nombre: d.nombre,
        descripcion: d.descripcion,
        categoriaId: d.categoriaId,
        visible: d.visible,
        destacado: d.destacado,
        orden: d.orden,
        tipo: "normal",
        formatoFisico: d.fisico
          ? { create: { precio: d.fisico.precio, stock: d.fisico.stock } }
          : undefined,
        formatoDigital: d.digital ? { create: { precio: d.digital.precio } } : undefined,
      },
      include: incluir,
    });
    return aProductoAdmin(f);
  }

  async actualizarProducto(id: string, c: CambiosProducto) {
    const { fisico, digital, ...datos } = c;
    const f = await this.db.$transaction(async (tx) => {
      if (fisico === null) await tx.formatoFisico.deleteMany({ where: { productoId: id } });
      if (fisico) {
        await tx.formatoFisico.upsert({
          where: { productoId: id },
          create: { productoId: id, precio: fisico.precio, stock: fisico.stock },
          update: { precio: fisico.precio, stock: fisico.stock },
        });
      }
      // Borra el formato con sus archivos (cascade). Core ya verificó que ninguno esté en pedidos.
      if (digital === null) await tx.formatoDigital.deleteMany({ where: { productoId: id } });
      if (digital) {
        await tx.formatoDigital.upsert({
          where: { productoId: id },
          create: { productoId: id, precio: digital.precio },
          update: { precio: digital.precio },
        });
      }
      return tx.producto.update({ where: { id }, data: datos, include: incluir });
    });
    return aProductoAdmin(f);
  }

  async borrarProducto(id: string) {
    await this.db.producto.delete({ where: { id } });
  }

  async ordenarProductos(ids: readonly string[]) {
    await this.db.$transaction(
      ids.map((id, orden) => this.db.producto.update({ where: { id }, data: { orden } })),
    );
  }

  async agregarImagen(productoId: string, imagen: { ruta: string; alt: string }) {
    const ultima = await this.db.imagenProducto.aggregate({
      where: { productoId },
      _max: { orden: true },
    });
    const i = await this.db.imagenProducto.create({
      data: {
        productoId,
        ruta: imagen.ruta,
        alt: imagen.alt,
        orden: (ultima._max.orden ?? -1) + 1,
      },
    });
    return aImagen(i);
  }

  async quitarImagen(imagenId: string) {
    await this.db.imagenProducto.deleteMany({ where: { id: imagenId } });
  }

  async ordenarImagenes(productoId: string, ids: readonly string[]) {
    await this.db.$transaction(
      ids.map((id, orden) =>
        this.db.imagenProducto.updateMany({ where: { id, productoId }, data: { orden } }),
      ),
    );
  }

  async agregarArchivo(
    productoId: string,
    a: { nombre: string; ruta: string; tamanioBytes: number },
  ) {
    const formato = await this.db.formatoDigital.findUniqueOrThrow({ where: { productoId } });
    const fila = await this.db.archivoDigital.create({
      data: {
        formatoDigitalId: formato.id,
        nombre: a.nombre,
        ruta: a.ruta,
        tamanioBytes: a.tamanioBytes,
      },
      include: { _count: { select: { descargas: true } } },
    });
    return aArchivo(fila);
  }

  async quitarArchivo(archivoId: string) {
    await this.db.archivoDigital.deleteMany({ where: { id: archivoId } });
  }

  async listarCategorias(): Promise<CategoriaAdmin[]> {
    const filas = await this.db.categoria.findMany({
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
      include: { _count: { select: { productos: true } } },
    });
    return filas.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      slug: c.slug,
      orden: c.orden,
      visible: c.visible,
      productos: c._count.productos,
    }));
  }

  async slugDeCategoriaEnUso(slug: string, exceptoId?: string) {
    const c = await this.db.categoria.findUnique({ where: { slug }, select: { id: true } });
    return !!c && c.id !== exceptoId;
  }

  private async categoria(id: string) {
    const c = (await this.listarCategorias()).find((x) => x.id === id);
    if (!c) throw new Error(`No existe la categoría ${id}`);
    return c;
  }

  async crearCategoria(d: DatosCategoria & { orden: number }) {
    const c = await this.db.categoria.create({ data: d });
    return this.categoria(c.id);
  }

  async actualizarCategoria(id: string, cambios: Partial<DatosCategoria>) {
    await this.db.categoria.update({ where: { id }, data: cambios });
    return this.categoria(id);
  }

  async borrarCategoria(id: string) {
    await this.db.categoria.delete({ where: { id } });
  }

  async ordenarCategorias(ids: readonly string[]) {
    await this.db.$transaction(
      ids.map((id, orden) => this.db.categoria.update({ where: { id }, data: { orden } })),
    );
  }

  async registrarCambio(c: CambioCatalogo) {
    await this.db.cambioCatalogo.create({
      data: {
        entidad: c.entidad,
        entidadId: c.entidadId,
        accion: c.accion,
        detalle: c.detalle.slice(0, 1000),
        usuarioId: c.admin.usuarioId,
        email: c.admin.email,
        creadoEn: c.en,
      },
    });
  }
}
