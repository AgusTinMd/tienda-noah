import type { ProductoPublico } from "@/core/catalogo/casos-de-uso";
import type { EdicionMailClub } from "@/core/catalogo/tipos";
import { BUCKETS } from "./buckets";

/**
 * URL pública de un archivo del bucket de imágenes (público). Las rutas del bucket privado
 * nunca pasan por acá: esas se sirven con links firmados.
 */
export function urlPublicaImagen(baseSupabase: string, ruta: string): string {
  if (/^https?:\/\//i.test(ruta)) return ruta;
  const tramos = ruta.split("/").filter((tramo) => tramo !== "");
  if (tramos.some((tramo) => tramo === "." || tramo === "..")) {
    throw new Error(`Ruta de imagen inválida: ${ruta}`);
  }
  const base = baseSupabase.replace(/\/+$/, "");
  const camino = tramos.map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${BUCKETS.imagenes.id}/${camino}`;
}

export interface ImagenPublica {
  url: string;
  alt: string;
  orden: number;
}

export type EdicionMailClubPublica = Omit<EdicionMailClub, "imagenBanner"> & {
  urlBanner: string | null;
};

/** Producto listo para las pantallas: igual que ProductoPublico, con URLs en vez de rutas. */
export type ProductoParaMostrar = Omit<ProductoPublico, "imagenes" | "edicionMailClub"> & {
  imagenes: ImagenPublica[];
  edicionMailClub: EdicionMailClubPublica | null;
};

export function conUrlsPublicas(
  producto: ProductoPublico,
  baseSupabase: string,
): ProductoParaMostrar {
  const { imagenes, edicionMailClub, ...resto } = producto;
  const edicion = edicionMailClub
    ? (() => {
        const { imagenBanner, ...datos } = edicionMailClub;
        return {
          ...datos,
          urlBanner: imagenBanner ? urlPublicaImagen(baseSupabase, imagenBanner) : null,
        };
      })()
    : null;
  return {
    ...resto,
    imagenes: [...imagenes]
      .sort((a, b) => a.orden - b.orden)
      .map((imagen) => ({
        url: urlPublicaImagen(baseSupabase, imagen.ruta),
        alt: imagen.alt,
        orden: imagen.orden,
      })),
    edicionMailClub: edicion,
  };
}
