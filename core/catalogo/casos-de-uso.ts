import type { Centavos } from "../compartido/dinero";
import type { Mes } from "../compartido/fechas";
import type { Reloj } from "../puertos/reloj";
import {
  digitalALaVenta,
  disponibilidadDe,
  estaAgotado,
  precioDe,
  precioDesde,
} from "./disponibilidad";
import { edicionVigente, mesDeEntrega } from "./mail-club";
import type { ConfiguracionCatalogo, RepositorioCatalogo } from "./puertos";
import type { Categoria, Disponibilidad, Formato, Producto } from "./tipos";

export interface DependenciasCatalogo {
  repositorio: RepositorioCatalogo;
  reloj: Reloj;
  configuracion: ConfiguracionCatalogo;
}

/**
 * Producto listo para mostrar en la tienda, con su disponibilidad calculada. El formato digital
 * aparece solo si tiene archivo para descargar.
 */
export interface ProductoPublico extends Omit<Producto, "formatoDigital"> {
  formatoDigital: { precio: Centavos } | null;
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
    formatoDigital: digitalALaVenta(producto) ? { precio: producto.formatoDigital!.precio } : null,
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

/** Solo tiene formato digital y todavía no tiene archivo: no se muestra hasta que lo tenga. */
function digitalSinArchivo(producto: Producto): boolean {
  return !producto.formatoFisico && !!producto.formatoDigital && !digitalALaVenta(producto);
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
    .filter((p) => esVisible(p) && !digitalSinArchivo(p))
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
  return seVende(producto, vigente) && !digitalSinArchivo(producto) ? aPublico(producto) : null;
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

/** Lo que muestra el banner de la portada de la edición a la venta. */
export interface EdicionPortada {
  id: string;
  slug: string;
  nombre: string;
  mes: Mes;
  tematica: string;
  textoBanner: string;
  /** Ruta en el bucket `imagenes`, o null. */
  imagenBanner: string | null;
  /** Null si no se vende en papel. */
  precioPapel: Centavos | null;
  /** Null si no se vende digital (o todavía no tiene archivo). */
  precioDigital: Centavos | null;
}

/**
 * Datos de la portada que no dependen de la hora (se pueden cachear hasta que cambie una
 * edición o el día de corte): las ediciones publicadas y visibles, y el día de corte.
 */
export interface DatosPortadaMailClub {
  ediciones: EdicionPortada[];
  diaCorte: number;
}

export async function datosPortadaMailClub(
  deps: DependenciasCatalogo,
): Promise<DatosPortadaMailClub> {
  const productos = await deps.repositorio.buscarProductos({ tipo: "mail_club" });
  const ediciones = productos
    .filter((p) => p.tipo === "mail_club" && p.edicionMailClub?.activa && esVisible(p))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      nombre: p.nombre,
      mes: p.edicionMailClub!.mes,
      tematica: p.edicionMailClub!.tematica,
      textoBanner: p.edicionMailClub!.textoBanner,
      imagenBanner: p.edicionMailClub!.imagenBanner,
      precioPapel: precioDe(p, "fisico"),
      precioDigital: precioDe(p, "digital"),
    }))
    .filter((e) => e.precioPapel !== null || e.precioDigital !== null);
  return { ediciones, diaCorte: await deps.configuracion.diaCorteMailClub() };
}

/** La edición que se puede comprar en `ahora` (la del mes de entrega), o null. */
export function edicionDePortada(datos: DatosPortadaMailClub, ahora: Date): EdicionPortada | null {
  const mes = mesDeEntrega(ahora, datos.diaCorte);
  return datos.ediciones.find((e) => e.mes === mes) ?? null;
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

/** Cómo está un ítem pedido (mismo producto y formato ya sumados), sin cortar en el primer problema. */
export interface EvaluacionItem extends ItemSolicitado {
  /** Null si el producto no existe. */
  producto: Producto | null;
  /** Precio actual del formato; null si no existe ese formato. */
  precioUnitario: Centavos | null;
  /** Null si se puede vender. */
  problema: MotivoNoDisponible | null;
  /** Unidades que quedan del formato (null = sin límite o no aplica). */
  stock: number | null;
}

/**
 * Evalúa cada ítem por separado: producto visible (y edición vigente si es del mail club),
 * formato existente y stock suficiente. Las cantidades del mismo producto y formato se suman.
 * Lo usan el carrito (que muestra cada línea con su estado) y `verificarDisponibilidad`.
 */
export async function evaluarItems(
  deps: DependenciasCatalogo,
  items: readonly ItemSolicitado[],
): Promise<EvaluacionItem[]> {
  const agrupados = new Map<string, ItemSolicitado>();
  for (const item of items) {
    const clave = `${item.productoId}|${item.formato}`;
    const previo = agrupados.get(clave);
    agrupados.set(clave, { ...item, cantidad: (previo?.cantidad ?? 0) + item.cantidad });
  }
  if (agrupados.size === 0) return [];

  const ids = [...new Set(items.map((i) => i.productoId))];
  const productos = new Map((await deps.repositorio.obtenerPorIds(ids)).map((p) => [p.id, p]));
  const hayMailClub = [...productos.values()].some((p) => p.tipo === "mail_club");
  const vigente = hayMailClub ? await mailClubVigente(deps) : null;

  return [...agrupados.values()].map((item) => {
    const producto = productos.get(item.productoId) ?? null;
    const precio = producto ? precioDe(producto, item.formato) : null;
    const disponibilidad = producto ? disponibilidadDe(producto, item.formato) : null;
    const evaluacion = (problema: MotivoNoDisponible | null): EvaluacionItem => ({
      ...item,
      producto,
      precioUnitario: precio,
      problema,
      stock: disponibilidad?.stock ?? null,
    });
    if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
      return evaluacion("cantidad_invalida");
    }
    if (!producto) return evaluacion("no_existe");
    if (!seVende(producto, vigente)) return evaluacion("no_disponible");
    if (!disponibilidad || precio === null) return evaluacion("formato_inexistente");
    if (!disponibilidad.disponible) return evaluacion("agotado");
    if (disponibilidad.stock !== null && item.cantidad > disponibilidad.stock) {
      return evaluacion("stock_insuficiente");
    }
    return evaluacion(null);
  });
}

/**
 * Chequea que una lista de ítems se pueda vender ahora (ver `evaluarItems`). Lo usa la
 * creación de pedidos: o se puede todo, o devuelve la lista de problemas.
 */
export async function verificarDisponibilidad(
  deps: DependenciasCatalogo,
  items: readonly ItemSolicitado[],
): Promise<ResultadoDisponibilidad> {
  if (items.length === 0) return { ok: false, problemas: [] };
  const lineas: LineaDisponible[] = [];
  const problemas: ProblemaDisponibilidad[] = [];
  for (const e of await evaluarItems(deps, items)) {
    if (e.problema) {
      problemas.push({
        productoId: e.productoId,
        formato: e.formato,
        motivo: e.problema,
        ...(e.problema === "stock_insuficiente" && e.stock !== null ? { stock: e.stock } : {}),
      });
    } else {
      lineas.push({
        producto: e.producto!,
        formato: e.formato,
        cantidad: e.cantidad,
        precioUnitario: e.precioUnitario!,
      });
    }
  }
  return problemas.length ? { ok: false, problemas } : { ok: true, lineas };
}
