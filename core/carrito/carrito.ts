import {
  evaluarItems,
  type DependenciasCatalogo,
  type EvaluacionItem,
  type MotivoNoDisponible,
} from "../catalogo/casos-de-uso";
import type { Formato, ImagenProducto } from "../catalogo/tipos";
import { multiplicar, sumar, type Centavos } from "../compartido/dinero";

/**
 * Carrito de invitado. Lo que se guarda (en una cookie, ver infra) es solo la lista de ítems con
 * el precio que se vio al agregarlos; todo lo demás (precio actual, stock, totales) se recalcula
 * acá en cada lectura. Lo guardado no es confiable: se sanea con `leerCarritoGuardado`.
 */
export interface ItemGuardado {
  productoId: string;
  formato: Formato;
  cantidad: number;
  /** Precio unitario cuando se agregó o se tocó el carrito por última vez: para avisar si cambió. */
  precioVisto: Centavos;
}

export const LIMITES_CARRITO = {
  /** Productos distintos (producto + formato). También mantiene chica la cookie. */
  lineas: 30,
  cantidadPorLinea: 99,
} as const;

export type ErrorCarrito =
  | MotivoNoDisponible
  /** Ya hay LIMITES_CARRITO.lineas líneas distintas. */
  | "carrito_lleno";

export type ResultadoCambioCarrito =
  | { ok: true; items: ItemGuardado[] }
  /** `items` es el carrito sin cambios. `stock` viene con stock_insuficiente. */
  | { ok: false; error: ErrorCarrito; items: ItemGuardado[]; stock?: number };

export type EstadoLinea = "ok" | "agotado" | "no_disponible" | "stock_insuficiente";

export interface LineaCarrito {
  productoId: string;
  formato: Formato;
  cantidad: number;
  nombre: string;
  /** Null si el producto ya no existe. */
  slug: string | null;
  /** Primera imagen del producto, por orden. */
  imagen: ImagenProducto | null;
  precioUnitario: Centavos;
  subtotal: Centavos;
  estado: EstadoLinea;
  /** Unidades que quedan, con estado stock_insuficiente. */
  stockDisponible: number | null;
  /** Precio visto antes, si cambió. */
  precioAnterior: Centavos | null;
}

export interface AvisoCarrito {
  tipo: Exclude<EstadoLinea, "ok"> | "precio_cambiado";
  productoId: string;
  formato: Formato;
  nombre: string;
  /** Unidades que quedan, para agotado y stock_insuficiente. */
  stock: number | null;
}

export interface VistaCarrito {
  lineas: LineaCarrito[];
  unidades: number;
  /** Suma de las líneas que se pueden comprar. */
  subtotal: Centavos;
  avisos: AvisoCarrito[];
  listoParaComprar: boolean;
  requiereEnvio: boolean;
}

/** Nombre de una línea cuyo producto ya no existe. */
export const NOMBRE_NO_DISPONIBLE = "Producto no disponible";

export interface ItemEntrada {
  productoId: string;
  formato: Formato;
  cantidad?: number;
}

type ClaveItem = Pick<ItemGuardado, "productoId" | "formato">;

const mismo = (a: ClaveItem, b: ClaveItem) =>
  a.productoId === b.productoId && a.formato === b.formato;

const estadoDe = (problema: MotivoNoDisponible | null): EstadoLinea => {
  if (problema === null) return "ok";
  if (problema === "agotado" || problema === "stock_insuficiente") return problema;
  return "no_disponible";
};

/**
 * Evalúa el carrito propuesto y, si la línea tocada se puede vender, lo devuelve con todas las
 * líneas al precio actual (el cliente ya lo está viendo: se dejan de avisar cambios de precio).
 */
async function aplicar(
  deps: DependenciasCatalogo,
  antes: ItemGuardado[],
  propuesto: ItemGuardado[],
  tocado: ClaveItem | null,
): Promise<ResultadoCambioCarrito> {
  const evaluaciones = await evaluarItems(deps, propuesto);
  const linea = tocado ? evaluaciones.find((e) => mismo(e, tocado)) : undefined;
  if (linea?.problema) {
    return {
      ok: false,
      error: linea.problema,
      items: antes,
      ...(linea.problema === "stock_insuficiente" && linea.stock !== null
        ? { stock: linea.stock }
        : {}),
    };
  }
  const items = propuesto.map((item) => {
    const e = evaluaciones.find((ev) => mismo(ev, item));
    return { ...item, precioVisto: e?.precioUnitario ?? item.precioVisto };
  });
  return { ok: true, items };
}

function cantidadValida(cantidad: number): boolean {
  return Number.isInteger(cantidad) && cantidad > 0 && cantidad <= LIMITES_CARRITO.cantidadPorLinea;
}

export async function agregarAlCarrito(
  deps: DependenciasCatalogo,
  items: ItemGuardado[],
  entrada: ItemEntrada,
): Promise<ResultadoCambioCarrito> {
  const cantidad = entrada.cantidad ?? 1;
  if (!cantidadValida(cantidad)) return { ok: false, error: "cantidad_invalida", items };
  const previo = items.find((i) => mismo(i, entrada));
  if (!previo && items.length >= LIMITES_CARRITO.lineas) {
    return { ok: false, error: "carrito_lleno", items };
  }
  const total = (previo?.cantidad ?? 0) + cantidad;
  if (total > LIMITES_CARRITO.cantidadPorLinea) {
    return { ok: false, error: "cantidad_invalida", items };
  }
  const clave = { productoId: entrada.productoId, formato: entrada.formato };
  const propuesto = previo
    ? items.map((i) => (mismo(i, clave) ? { ...i, cantidad: total } : i))
    : [...items, { ...clave, cantidad, precioVisto: 0 }];
  return aplicar(deps, items, propuesto, clave);
}

/** Cantidad 0 quita la línea (siempre se puede, aunque el producto esté agotado). */
export async function cambiarCantidad(
  deps: DependenciasCatalogo,
  items: ItemGuardado[],
  entrada: Required<ItemEntrada>,
): Promise<ResultadoCambioCarrito> {
  const clave = { productoId: entrada.productoId, formato: entrada.formato };
  if (entrada.cantidad === 0) return aplicar(deps, items, quitarDelCarrito(items, clave), null);
  if (!cantidadValida(entrada.cantidad)) return { ok: false, error: "cantidad_invalida", items };
  if (!items.some((i) => mismo(i, clave))) {
    return agregarAlCarrito(deps, items, entrada);
  }
  const propuesto = items.map((i) => (mismo(i, clave) ? { ...i, cantidad: entrada.cantidad } : i));
  return aplicar(deps, items, propuesto, clave);
}

export function quitarDelCarrito(items: ItemGuardado[], clave: ClaveItem): ItemGuardado[] {
  return items.filter((i) => !mismo(i, clave));
}

/** El carrito con precios, stock y totales actuales, y los avisos para mostrar. */
export async function verCarrito(
  deps: DependenciasCatalogo,
  items: ItemGuardado[],
): Promise<VistaCarrito> {
  const evaluaciones = items.length ? await evaluarItems(deps, items) : [];
  const lineas: LineaCarrito[] = [];
  const avisos: AvisoCarrito[] = [];

  for (const item of items) {
    const e = evaluaciones.find((ev) => mismo(ev, item)) as EvaluacionItem;
    const estado = estadoDe(e.problema);
    const nombre = e.producto?.nombre ?? NOMBRE_NO_DISPONIBLE;
    const precioUnitario = e.precioUnitario ?? item.precioVisto;
    const precioAnterior =
      e.precioUnitario !== null && e.precioUnitario !== item.precioVisto ? item.precioVisto : null;
    const imagen = e.producto
      ? ([...e.producto.imagenes].sort((a, b) => a.orden - b.orden)[0] ?? null)
      : null;

    lineas.push({
      productoId: item.productoId,
      formato: item.formato,
      cantidad: item.cantidad,
      nombre,
      slug: e.producto?.slug ?? null,
      imagen,
      precioUnitario,
      subtotal: multiplicar(precioUnitario, item.cantidad),
      estado,
      stockDisponible: estado === "stock_insuficiente" ? e.stock : null,
      precioAnterior,
    });

    const aviso = (tipo: AvisoCarrito["tipo"], stock: number | null) =>
      avisos.push({ tipo, productoId: item.productoId, formato: item.formato, nombre, stock });
    if (estado !== "ok") {
      aviso(estado, estado === "no_disponible" ? null : e.stock);
    }
    if (precioAnterior !== null) aviso("precio_cambiado", null);
  }

  const comprables = lineas.filter((l) => l.estado === "ok");
  return {
    lineas,
    unidades: lineas.reduce((n, l) => n + l.cantidad, 0),
    subtotal: sumar(comprables.map((l) => l.subtotal)),
    avisos,
    listoParaComprar: lineas.length > 0 && comprables.length === lineas.length,
    requiereEnvio: lineas.some((l) => l.formato === "fisico"),
  };
}

// ─────────────────────────────── Guardado ───────────────────────────────

/** Forma compacta para la cookie: [productoId, "f" | "d", cantidad, precioVisto]. */
export type ItemCompacto = [string, "f" | "d", number, number];

export function itemsDelCarrito(items: ItemGuardado[]): ItemCompacto[] {
  return items.map((i) => [
    i.productoId,
    i.formato === "fisico" ? "f" : "d",
    i.cantidad,
    i.precioVisto,
  ]);
}

const entero = (n: unknown, minimo: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= minimo;

/** Sanea lo que vino guardado: descarta lo inválido, junta repetidos y aplica los límites. */
export function leerCarritoGuardado(valor: unknown): ItemGuardado[] {
  if (!Array.isArray(valor)) return [];
  const items: ItemGuardado[] = [];
  for (const crudo of valor) {
    if (!Array.isArray(crudo)) continue;
    const [productoId, f, cantidad, precioVisto] = crudo as unknown[];
    if (typeof productoId !== "string" || productoId === "" || productoId.length > 64) continue;
    if (f !== "f" && f !== "d") continue;
    if (!entero(cantidad, 1) || !entero(precioVisto, 0)) continue;
    const formato: Formato = f === "f" ? "fisico" : "digital";
    const previo = items.find((i) => mismo(i, { productoId, formato }));
    if (previo) {
      previo.cantidad = Math.min(previo.cantidad + cantidad, LIMITES_CARRITO.cantidadPorLinea);
      continue;
    }
    if (items.length >= LIMITES_CARRITO.lineas) continue;
    items.push({
      productoId,
      formato,
      cantidad: Math.min(cantidad, LIMITES_CARRITO.cantidadPorLinea),
      precioVisto,
    });
  }
  return items;
}
