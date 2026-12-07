import "server-only";
import {
  listarCategorias,
  listarProductos,
  verMailClub,
  verProducto,
  type DependenciasCatalogo,
  type FiltrosProductos,
  type MailClubActual,
} from "@/core/catalogo/casos-de-uso";
import { prisma } from "./prisma/cliente";
import {
  ConfiguracionCatalogoPrisma,
  RepositorioCatalogoPrisma,
} from "./prisma/repositorio-catalogo";
import { relojDelSistema } from "./sistema";
import { conUrlsPublicas, type ProductoParaMostrar } from "./storage/urls";

export type { FiltrosProductos, OrdenProductos } from "@/core/catalogo/casos-de-uso";
export type { Categoria } from "@/core/catalogo/tipos";
export type { EdicionMailClubPublica, ImagenPublica, ProductoParaMostrar } from "./storage/urls";

export type MailClubParaMostrar = Omit<MailClubActual, "edicion"> & {
  edicion: ProductoParaMostrar | null;
};

/** Casos de uso de catálogo armados con Prisma. Se usa solo del lado del servidor. */
export function dependenciasCatalogo(): DependenciasCatalogo {
  return {
    repositorio: new RepositorioCatalogoPrisma(prisma),
    configuracion: new ConfiguracionCatalogoPrisma(prisma),
    reloj: relojDelSistema,
  };
}

/** URL del proyecto de Supabase (no es secreta: es la base de las URLs públicas). */
function baseSupabase(): string {
  const url = process.env.SUPABASE_URL;
  if (!url) throw new Error("Falta SUPABASE_URL en el entorno (ver .env.example).");
  return url;
}

const mostrar = (producto: Parameters<typeof conUrlsPublicas>[0]) =>
  conUrlsPublicas(producto, baseSupabase());

/**
 * Catálogo real para las pantallas (Server Components o Server Actions):
 *
 *   import { catalogo } from "@/infra/catalogo";
 *   const productos = await catalogo.listarProductos({ categoriaSlug: "stickers" });
 *
 * Los precios vienen en centavos. Las imágenes y el banner del mail club vienen con URL
 * pública lista para <Image> de next/image.
 */
export const catalogo = {
  listarCategorias: () => listarCategorias(dependenciasCatalogo()),
  listarProductos: async (filtros?: FiltrosProductos): Promise<ProductoParaMostrar[]> =>
    (await listarProductos(dependenciasCatalogo(), filtros)).map(mostrar),
  verProducto: async (slug: string): Promise<ProductoParaMostrar | null> => {
    const producto = await verProducto(dependenciasCatalogo(), slug);
    return producto ? mostrar(producto) : null;
  },
  verMailClub: async (): Promise<MailClubParaMostrar> => {
    const actual = await verMailClub(dependenciasCatalogo());
    return { ...actual, edicion: actual.edicion ? mostrar(actual.edicion) : null };
  },
};
