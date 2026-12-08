import type { FiltrosProductos, OrdenProductos } from "@/core/catalogo/casos-de-uso";

/** Filtros de la tienda tal como viajan en la URL (/tienda?categoria=prints&q=gato). */
export interface FiltrosUrl {
  categoria: string;
  q: string;
  formato: "" | "fisico" | "digital";
  /** "1" oculta los agotados. */
  disponibles: "" | "1";
  orden: OrdenProductos;
}

export const ORDENES: { valor: OrdenProductos; texto: string }[] = [
  { valor: "destacados", texto: "Destacados" },
  { valor: "nuevos", texto: "Novedades" },
  { valor: "precio_asc", texto: "Menor precio" },
  { valor: "precio_desc", texto: "Mayor precio" },
];

type Parametros = Record<string, string | string[] | undefined>;

const primero = (valor: string | string[] | undefined) =>
  (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? "";

/** Lee los filtros de la URL. Lo que no se reconoce se ignora. */
export function leerFiltros(parametros: Parametros): FiltrosUrl {
  const formato = primero(parametros.formato);
  const orden = primero(parametros.orden);
  return {
    categoria: primero(parametros.categoria).slice(0, 80),
    q: primero(parametros.q).slice(0, 80),
    formato: formato === "fisico" || formato === "digital" ? formato : "",
    disponibles: primero(parametros.disponibles) === "1" ? "1" : "",
    orden: ORDENES.some((o) => o.valor === orden) ? (orden as OrdenProductos) : "destacados",
  };
}

/** Lo que se le pide al catálogo. */
export function aFiltrosProductos(filtros: FiltrosUrl): FiltrosProductos {
  return {
    categoriaSlug: filtros.categoria || undefined,
    texto: filtros.q || undefined,
    formato: filtros.formato || undefined,
    soloDisponibles: filtros.disponibles === "1" || undefined,
    orden: filtros.orden,
  };
}

/** URL de la tienda con estos filtros, sin los vacíos ni el orden por defecto. */
export function urlTienda(filtros: Partial<FiltrosUrl>, base = "/tienda"): string {
  const parametros = new URLSearchParams();
  for (const clave of ["categoria", "q", "formato", "disponibles", "orden"] as const) {
    const valor = filtros[clave];
    if (!valor || (clave === "orden" && valor === "destacados")) continue;
    parametros.set(clave, valor);
  }
  const busqueda = parametros.toString();
  return busqueda ? `${base}?${busqueda}` : base;
}
