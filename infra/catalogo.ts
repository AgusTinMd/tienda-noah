import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import {
  datosPortadaMailClub,
  edicionDePortada,
  listarCategorias,
  listarProductos,
  verMailClub,
  verProducto,
  type DependenciasCatalogo,
  type EdicionPortada,
  type FiltrosProductos,
  type MailClubActual,
} from "@/core/catalogo/casos-de-uso";
import { dependencias, vencerReservasAlDia } from "./servidor";
import { ETIQUETA_MAIL_CLUB } from "./etiquetas-cache";
import { conUrlsPublicas, urlPublicaImagen, type ProductoParaMostrar } from "./storage/urls";

export type { FiltrosProductos, OrdenProductos } from "@/core/catalogo/casos-de-uso";
export type { Categoria } from "@/core/catalogo/tipos";
export type { EdicionMailClubPublica, ImagenPublica, ProductoParaMostrar } from "./storage/urls";

export type MailClubParaMostrar = Omit<MailClubActual, "edicion"> & {
  edicion: ProductoParaMostrar | null;
};

/** La edición del mail club a la venta hoy, para el banner de la portada. */
export type PortadaMailClub = Omit<EdicionPortada, "imagenBanner"> & {
  /** URL pública del banner (lista para <Image>), o null. */
  urlBanner: string | null;
  /** Día del mes hasta el cual una compra entra en la carta de `mes` ("Comprá hasta el 20…"). */
  diaCorte: number;
};

/**
 * Las ediciones publicadas y el día de corte, cacheados hasta que el panel cambie una edición o la
 * configuración (updateTag con ETIQUETA_MAIL_CLUB). La hora no entra al caché: la edición del día
 * se elige afuera, así que el cambio de edición en el corte no espera a que venza nada.
 */
async function datosPortadaCacheados() {
  "use cache";
  cacheTag(ETIQUETA_MAIL_CLUB);
  cacheLife("days");
  return datosPortadaMailClub(dependenciasCatalogo());
}

/** Casos de uso de catálogo armados con Prisma. Se usa solo del lado del servidor. */
export function dependenciasCatalogo(): DependenciasCatalogo {
  return dependencias().catalogo;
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
  listarProductos: async (filtros?: FiltrosProductos): Promise<ProductoParaMostrar[]> => {
    await vencerReservasAlDia();
    return (await listarProductos(dependenciasCatalogo(), filtros)).map(mostrar);
  },
  verProducto: async (slug: string): Promise<ProductoParaMostrar | null> => {
    await vencerReservasAlDia();
    const producto = await verProducto(dependenciasCatalogo(), slug);
    return producto ? mostrar(producto) : null;
  },
  /**
   * La edición a la venta hoy (según el corte) para el banner de la portada, o null. Lee la hora
   * de la visita: va dentro de <Suspense>.
   */
  portadaMailClub: async (): Promise<PortadaMailClub | null> => {
    await connection();
    const datos = await datosPortadaCacheados();
    const edicion = edicionDePortada(datos, dependenciasCatalogo().reloj.ahora());
    if (!edicion) return null;
    const { imagenBanner, ...resto } = edicion;
    return {
      ...resto,
      diaCorte: datos.diaCorte,
      urlBanner: imagenBanner ? urlPublicaImagen(baseSupabase(), imagenBanner) : null,
    };
  },
  verMailClub: async (): Promise<MailClubParaMostrar> => {
    const actual = await verMailClub(dependenciasCatalogo());
    return { ...actual, edicion: actual.edicion ? mostrar(actual.edicion) : null };
  },
};
