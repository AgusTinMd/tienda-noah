import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listarCategorias, listarProductos } from "@/core/catalogo/casos-de-uso";
import { dependenciasCatalogo } from "@/infra/catalogo";
import { urlPublica } from "@/infra/rutas";
import { enlacesLegales, enlacesPrincipales, hrefArrepentimiento } from "./(tienda)/navegacion";

/**
 * /sitemap.xml: las páginas públicas, las categorías visibles y los productos a la venta. Quedan
 * afuera las que no se indexan (panel, cuenta, carrito, checkout, seguimiento, /dev).
 *
 * Se arma en cada pedido (connection), así `next build` no necesita la base y un producto nuevo
 * u oculto se refleja enseguida. Si la base no responde, da error en vez de un mapa incompleto:
 * los buscadores vuelven a probar y conservan el anterior.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const deps = dependenciasCatalogo();
  const [categorias, productos] = await Promise.all([
    listarCategorias(deps),
    listarProductos(deps),
  ]);
  const base = urlPublica();
  return [
    "/",
    ...enlacesPrincipales.map((e) => e.href),
    hrefArrepentimiento,
    ...enlacesLegales.map((e) => e.href),
    ...categorias.map((c) => `/tienda?categoria=${encodeURIComponent(c.slug)}`),
    ...productos.map((p) => `/tienda/${encodeURIComponent(p.slug)}`),
  ].map((ruta) => ({ url: `${base}${ruta}` }));
}
