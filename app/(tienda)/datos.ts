import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { verCarrito } from "@/app/acciones/carrito";
import { sesionActual } from "@/app/acciones/cuenta";
import type { Carrito, UsuarioActual } from "@/app/acciones/tipos";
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

/**
 * El carrito del visitante (cookie del servidor). Si la acción falla, devuelve null para que el
 * encabezado y las páginas sigan andando; el error queda en el log del servidor.
 */
export async function leerCarrito(): Promise<Carrito | null> {
  await connection();
  try {
    return await verCarrito();
  } catch (error) {
    unstable_rethrow(error);
    console.error("No se pudo leer el carrito", error);
    return null;
  }
}

/**
 * El usuario con sesión iniciada, o null. Si la lectura falla, se trata como sin sesión para que
 * el encabezado siga andando; el error queda en el log del servidor.
 */
export async function leerSesion(): Promise<UsuarioActual | null> {
  await connection();
  try {
    return await sesionActual();
  } catch (error) {
    unstable_rethrow(error);
    console.error("No se pudo leer la sesión", error);
    return null;
  }
}
