import "server-only";
import {
  listarCategorias,
  listarProductos,
  verMailClub,
  verProducto,
  type DependenciasCatalogo,
  type FiltrosProductos,
} from "@/core/catalogo/casos-de-uso";
import { prisma } from "./prisma/cliente";
import {
  ConfiguracionCatalogoPrisma,
  RepositorioCatalogoPrisma,
} from "./prisma/repositorio-catalogo";
import { relojDelSistema } from "./sistema";

export type {
  FiltrosProductos,
  MailClubActual,
  OrdenProductos,
  ProductoPublico,
} from "@/core/catalogo/casos-de-uso";
export type { Categoria } from "@/core/catalogo/tipos";

/** Casos de uso de catálogo armados con Prisma. Se usa solo del lado del servidor. */
export function dependenciasCatalogo(): DependenciasCatalogo {
  return {
    repositorio: new RepositorioCatalogoPrisma(prisma),
    configuracion: new ConfiguracionCatalogoPrisma(prisma),
    reloj: relojDelSistema,
  };
}

/**
 * Catálogo real para las pantallas (Server Components o Server Actions):
 *
 *   import { catalogo } from "@/infra/catalogo";
 *   const productos = await catalogo.listarProductos({ categoriaSlug: "stickers" });
 *
 * Los precios vienen en centavos y las imágenes con su ruta en el bucket público.
 */
export const catalogo = {
  listarCategorias: () => listarCategorias(dependenciasCatalogo()),
  listarProductos: (filtros?: FiltrosProductos) => listarProductos(dependenciasCatalogo(), filtros),
  verProducto: (slug: string) => verProducto(dependenciasCatalogo(), slug),
  verMailClub: () => verMailClub(dependenciasCatalogo()),
};
