import type { FiltrosProductos, OrdenProductos } from "@/core/catalogo/casos-de-uso";

/** Filtros de la tienda tal como viajan en la URL (/tienda?categoria=prints&q=gato). */
export interface FiltrosUrl {
  categoria: string;
  q: string;
  formato: "" | "fisico" | "digital";
  /** "1" oculta los agotados. */
  disponibles: "" | "1";
  /** Rango de precio en pesos enteros, como lo escribe la gente ("" = sin límite). */
  precioMin: string;
  precioMax: string;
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

/**
 * Un precio en pesos enteros: "2.500", "$ 2500" y "2500,50" dan "2500". Vacío si no hay número.
 * Se corta en 9 cifras para no pedir montos absurdos.
 */
export function leerPesos(valor: string | string[] | undefined): string {
  const digitos = primero(valor).split(",")[0].replace(/\D/g, "").slice(0, 9);
  return digitos ? String(Number(digitos)) : "";
}

/** Lee los filtros de la URL. Lo que no se reconoce se ignora. */
export function leerFiltros(parametros: Parametros): FiltrosUrl {
  const formato = primero(parametros.formato);
  const orden = primero(parametros.orden);
  return {
    categoria: primero(parametros.categoria).slice(0, 80),
    q: primero(parametros.q).slice(0, 80),
    formato: formato === "fisico" || formato === "digital" ? formato : "",
    disponibles: primero(parametros.disponibles) === "1" ? "1" : "",
    precioMin: leerPesos(parametros.precioMin),
    precioMax: leerPesos(parametros.precioMax),
    orden: ORDENES.some((o) => o.valor === orden) ? (orden as OrdenProductos) : "destacados",
  };
}

const aCentavos = (pesos: string) => (pesos ? Number(pesos) * 100 : undefined);

/** Lo que se le pide al catálogo. Los precios van en centavos. */
export function aFiltrosProductos(filtros: FiltrosUrl): FiltrosProductos {
  return {
    categoriaSlug: filtros.categoria || undefined,
    texto: filtros.q || undefined,
    formato: filtros.formato || undefined,
    soloDisponibles: filtros.disponibles === "1" || undefined,
    precioMin: aCentavos(filtros.precioMin),
    precioMax: aCentavos(filtros.precioMax),
    orden: filtros.orden,
  };
}

/** El chip del rango de precio, o null si no hay rango. Si viene invertido, se da vuelta. */
export function textoPrecio(
  filtros: Pick<FiltrosUrl, "precioMin" | "precioMax">,
  formatear: (pesos: number) => string,
): string | null {
  const min = filtros.precioMin ? Number(filtros.precioMin) : null;
  const max = filtros.precioMax ? Number(filtros.precioMax) : null;
  if (min !== null && max !== null) {
    const [a, b] = min <= max ? [min, max] : [max, min];
    return `${formatear(a)} a ${formatear(b)}`;
  }
  if (min !== null) return `Desde ${formatear(min)}`;
  if (max !== null) return `Hasta ${formatear(max)}`;
  return null;
}

/** URL de la tienda con estos filtros, sin los vacíos ni el orden por defecto. */
export function urlTienda(filtros: Partial<FiltrosUrl>, base = "/tienda"): string {
  const parametros = new URLSearchParams();
  const claves = ["categoria", "q", "formato", "disponibles", "precioMin", "precioMax", "orden"];
  for (const clave of claves as (keyof FiltrosUrl)[]) {
    const valor = filtros[clave];
    if (!valor || (clave === "orden" && valor === "destacados")) continue;
    parametros.set(clave, valor);
  }
  const busqueda = parametros.toString();
  return busqueda ? `${base}?${busqueda}` : base;
}
