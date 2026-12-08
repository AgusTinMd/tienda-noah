import "server-only";
import { connection } from "next/server";
import { catalogo } from "@/infra/catalogo";
import { cliente } from "@/cliente";
import type { ProductoParaMostrar } from "@/infra/catalogo";

/**
 * El catálogo real, leído al momento de cada visita (stock y precios cambian). `connection()`
 * evita que se consulte la base al prerenderizar en el build: las pantallas que lo usan van
 * dentro de <Suspense>.
 */
export async function leerCatalogo() {
  await connection();
  return catalogo;
}

/** Cómo se muestra la foto del producto en las tarjetas y en la ficha. */
export function presentacionDe(producto: Pick<ProductoParaMostrar, "categoria">) {
  return producto.categoria && cliente.marca.categoriasConFoto.includes(producto.categoria.slug)
    ? ("foto" as const)
    : ("recorte" as const);
}

export const hrefProducto = (slug: string) => `/tienda/${encodeURIComponent(slug)}`;
