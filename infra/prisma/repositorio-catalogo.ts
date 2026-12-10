import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  ConfiguracionCatalogo,
  CriterioBusqueda,
  RepositorioCatalogo,
} from "@/core/catalogo/puertos";
import type { Categoria, Producto } from "@/core/catalogo/tipos";

const incluirProducto = {
  categoria: true,
  imagenes: { orderBy: { orden: "asc" } },
  formatoFisico: true,
  formatoDigital: { include: { _count: { select: { archivos: true } } } },
  edicionMailClub: true,
} satisfies Prisma.ProductoInclude;

type FilaProducto = Prisma.ProductoGetPayload<{ include: typeof incluirProducto }>;

function aCategoria(fila: {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
  visible: boolean;
}): Categoria {
  return {
    id: fila.id,
    nombre: fila.nombre,
    slug: fila.slug,
    orden: fila.orden,
    visible: fila.visible,
  };
}

export function aProducto(fila: FilaProducto): Producto {
  return {
    id: fila.id,
    slug: fila.slug,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    categoria: fila.categoria ? aCategoria(fila.categoria) : null,
    imagenes: fila.imagenes.map((i) => ({ ruta: i.ruta, alt: i.alt, orden: i.orden })),
    visible: fila.visible,
    destacado: fila.destacado,
    orden: fila.orden,
    tipo: fila.tipo,
    formatoFisico: fila.formatoFisico
      ? { precio: fila.formatoFisico.precio, stock: fila.formatoFisico.stock }
      : null,
    formatoDigital: fila.formatoDigital
      ? {
          precio: fila.formatoDigital.precio,
          tieneArchivo: fila.formatoDigital._count.archivos > 0,
        }
      : null,
    edicionMailClub: fila.edicionMailClub
      ? {
          mes: fila.edicionMailClub.mes,
          tematica: fila.edicionMailClub.tematica,
          textoBanner: fila.edicionMailClub.textoBanner,
          imagenBanner: fila.edicionMailClub.imagenBanner,
          activa: fila.edicionMailClub.activa,
        }
      : null,
    creadoEn: fila.creadoEn,
  };
}

export class RepositorioCatalogoPrisma implements RepositorioCatalogo {
  constructor(private readonly db: PrismaClient) {}

  async listarCategorias(): Promise<Categoria[]> {
    const filas = await this.db.categoria.findMany({
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    });
    return filas.map(aCategoria);
  }

  async buscarProductos(criterio: CriterioBusqueda): Promise<Producto[]> {
    const texto = criterio.texto?.trim();
    const filas = await this.db.producto.findMany({
      where: {
        ...(criterio.categoriaSlug ? { categoria: { slug: criterio.categoriaSlug } } : {}),
        ...(criterio.tipo ? { tipo: criterio.tipo } : {}),
        ...(texto
          ? {
              OR: [
                { nombre: { contains: texto, mode: "insensitive" } },
                { descripcion: { contains: texto, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: incluirProducto,
    });
    return filas.map(aProducto);
  }

  async obtenerPorSlug(slug: string): Promise<Producto | null> {
    const fila = await this.db.producto.findUnique({ where: { slug }, include: incluirProducto });
    return fila ? aProducto(fila) : null;
  }

  async obtenerPorIds(ids: readonly string[]): Promise<Producto[]> {
    if (ids.length === 0) return [];
    const filas = await this.db.producto.findMany({
      where: { id: { in: [...ids] } },
      include: incluirProducto,
    });
    return filas.map(aProducto);
  }
}

/** Día de corte por defecto si todavía no existe la fila de configuración. */
const DIA_CORTE_POR_DEFECTO = 20;

export class ConfiguracionCatalogoPrisma implements ConfiguracionCatalogo {
  constructor(private readonly db: PrismaClient) {}

  async diaCorteMailClub(): Promise<number> {
    const config = await this.db.configTienda.findUnique({
      where: { id: 1 },
      select: { diaCorteMailClub: true },
    });
    return config?.diaCorteMailClub ?? DIA_CORTE_POR_DEFECTO;
  }
}
