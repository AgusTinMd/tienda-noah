import type { Centavos } from "../compartido/dinero";
import type { Mes } from "../compartido/fechas";
import type { Reloj } from "../puertos/reloj";
import { disponibilidadDe, estaAgotado, precioDe, precioDesde } from "./disponibilidad";
import { edicionVigente, mesDeEntrega } from "./mail-club";
import type { ConfiguracionCatalogo, RepositorioCatalogo } from "./puertos";
import type { Categoria, Disponibilidad, Formato, Producto } from "./tipos";

export interface DependenciasCatalogo {
  repositorio: RepositorioCatalogo;
  reloj: Reloj;
  configuracion: ConfiguracionCatalogo;
}

/** Producto listo para mostrar en la tienda, con su disponibilidad calculada. */
export interface ProductoPublico extends Producto {
  disponibilidad: { fisico: Disponibilidad | null; digital: Disponibilidad | null };
  agotado: boolean;
  precioDesde: Centavos | null;
}

export type OrdenProductos = "destacados" | "precio_asc" | "precio_desc" | "nuevos";

export interface FiltrosProductos {
  categoriaSlug?: string;
  texto?: string;
  /** Solo productos que tienen este formato. */
  formato?: Formato;
  /** Oculta los agotados. Por defecto se muestran, marcados como agotados. */
  soloDisponibles?: boolean;
  orden?: OrdenProductos;
}

function aPublico(producto: Producto): ProductoPublico {
  return {
    ...producto,
    disponibilidad: {
      fisico: disponibilidadDe(producto, "fisico"),
      digital: disponibilidadDe(producto, "digital"),
    },
    agotado: estaAgotado(producto),
    precioDesde: precioDesde(producto),
  };
}

function esVisible(producto: Producto): boolean {
  return producto.visible && (producto.categoria === null || producto.categoria.visible);
}

/** Productos de tipo mail_club que se pueden comprar ahora (como mucho, la edición vigente). */
async function mailClubVigente(deps: DependenciasCatalogo): Promise<Producto | null> {
  const ediciones = await deps.repositorio.buscarProductos({ tipo: "mail_club" });
  const diaCorte = await deps.configuracion.diaCorteMailClub();
  return edicionVigente(ediciones, deps.reloj.ahora(), diaCorte);
}

/** Un producto se puede mostrar y vender si es visible y, si es del mail club, si es la edición vigente. */
function seVende(producto: Producto, vigente: Producto | null): boolean {
  if (!esVisible(producto)) return false;
  return producto.tipo !== "mail_club" || producto.id === vigente?.id;
}

const comparadores: Record<OrdenProductos, (a: ProductoPublico, b: ProductoPublico) => number> = {
  destacados: (a, b) =>
    Number(b.destacado) - Number(a.destacado) ||
    a.orden - b.orden ||
    a.nombre.localeCompare(b.nombre, "es"),
  precio_asc: (a, b) => (a.precioDesde ?? Infinity) - (b.precioDesde ?? Infinity),
  precio_desc: (a, b) => (b.precioDesde ?? -Infinity) - (a.precioDesde ?? -Infinity),
  nuevos: (a, b) => b.creadoEn.getTime() - a.creadoEn.getTime(),
};

export async function listarCategorias(deps: DependenciasCatalogo): Promise<Categoria[]> {
  const categorias = await deps.repositorio.listarCategorias();
  return categorias.filter((c) => c.visible).sort((a, b) => a.orden - b.orden);
}

/**
 * Productos del catálogo. El mail club no aparece acá: se muestra con `verMailClub`.
 */
export async function listarProductos(
  deps: DependenciasCatalogo,
  filtros: FiltrosProductos = {},
): Promise<ProductoPublico[]> {
  const encontrados = await deps.repositorio.buscarProductos({
    categoriaSlug: filtros.categoriaSlug,
    texto: filtros.texto?.trim() || undefined,
    tipo: "normal",
  });
  return encontrados
    .filter(esVisible)
    .filter((p) => !filtros.formato || disponibilidadDe(p, filtros.formato) !== null)
    .map(aPublico)
    .filter((p) => !filtros.soloDisponibles || !p.agotado)
    .sort(comparadores[filtros.orden ?? "destacados"]);
}

export async function verProducto(
  deps: DependenciasCatalogo,
  slug: string,
): Promise<ProductoPublico | null> {
  const producto = await deps.repositorio.obtenerPorSlug(slug);
  if (!producto) return null;
  const vigente = producto.tipo === "mail_club" ? await mailClubVigente(deps) : null;
  return seVende(producto, vigente) ? aPublico(producto) : null;
}

export interface MailClubActual {
  /** La edición que se puede comprar ahora; null si la del mes de entrega no está cargada. */
  edicion: ProductoPublico | null;
  /** Carta en la que entra una compra hecha ahora (AAAA-MM). */
  mesEntrega: Mes;
  /** Día hasta el cual se compra para recibir la carta de `mesEntrega`. */
  diaCorte: number;
}

export async function verMailClub(deps: DependenciasCatalogo): Promise<MailClubActual> {
  const diaCorte = await deps.configuracion.diaCorteMailClub();
  const vigente = await mailClubVigente(deps);
  return {
    edicion: vigente && esVisible(vigente) ? aPublico(vigente) : null,
    mesEntrega: mesDeEntrega(deps.reloj.ahora(), diaCorte),
    diaCorte,
  };
}

export interface ItemSolicitado {
  productoId: string;
  formato: Formato;
  cantidad: number;
}

export type MotivoNoDisponible =
  | "no_existe"
  | "no_disponible"
  | "formato_inexistente"
  | "agotado"
  | "stock_insuficiente"
  | "cantidad_invalida";

export interface ProblemaDisponibilidad {
  productoId: string;
  formato: Formato;
  motivo: MotivoNoDisponible;
  /** Unidades que quedan, cuando el motivo es stock_insuficiente. */
  stock?: number;
}

export interface LineaDisponible {
  producto: Producto;
  formato: Formato;
  cantidad: number;
  /** Precio actual del formato, que el pedido congela. */
  precioUnitario: Centavos;
}

export type ResultadoDisponibilidad =
  | { ok: true; lineas: LineaDisponible[] }
  /** Sin ítems: ok false con la lista de problemas vacía. */
  | { ok: false; problemas: ProblemaDisponibilidad[] };

/**
 * Chequea que una lista de ítems se pueda vender ahora: producto visible (y edición vigente si
 * es del mail club), formato existente y stock suficiente. Las cantidades del mismo producto y
 * formato se suman. Lo usan el carrito y la creación de pedidos.
 */
export async function verificarDisponibilidad(
  deps: DependenciasCatalogo,
  items: readonly ItemSolicitado[],
): Promise<ResultadoDisponibilidad> {
  if (items.length === 0) return { ok: false, problemas: [] };

  const agrupados = new Map<string, ItemSolicitado>();
  for (const item of items) {
    const clave = `${item.productoId}|${item.formato}`;
    const previo = agrupados.get(clave);
    agrupados.set(clave, { ...item, cantidad: (previo?.cantidad ?? 0) + item.cantidad });
  }

  const ids = [...new Set(items.map((i) => i.productoId))];
  const productos = new Map((await deps.repositorio.obtenerPorIds(ids)).map((p) => [p.id, p]));
  const hayMailClub = [...productos.values()].some((p) => p.tipo === "mail_club");
  const vigente = hayMailClub ? await mailClubVigente(deps) : null;

  const lineas: LineaDisponible[] = [];
  const problemas: ProblemaDisponibilidad[] = [];

  for (const item of agrupados.values()) {
    const { productoId, formato, cantidad } = item;
    const problema = (motivo: MotivoNoDisponible, extra: { stock?: number } = {}) =>
      problemas.push({ productoId, formato, motivo, ...extra });

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      problema("cantidad_invalida");
      continue;
    }
    const producto = productos.get(productoId);
    if (!producto) {
      problema("no_existe");
      continue;
    }
    if (!seVende(producto, vigente)) {
      problema("no_disponible");
      continue;
    }
    const disponibilidad = disponibilidadDe(producto, formato);
    const precio = precioDe(producto, formato);
    if (!disponibilidad || precio === null) {
      problema("formato_inexistente");
      continue;
    }
    if (!disponibilidad.disponible) {
      problema("agotado");
      continue;
    }
    if (disponibilidad.stock !== null && cantidad > disponibilidad.stock) {
      problema("stock_insuficiente", { stock: disponibilidad.stock });
      continue;
    }
    lineas.push({ producto, formato, cantidad, precioUnitario: precio });
  }

  return problemas.length ? { ok: false, problemas } : { ok: true, lineas };
}
