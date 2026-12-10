import type { Centavos } from "@/core/compartido/dinero";
import { secciones } from "../navegacion";
import type { FiltroProductosPanel } from "@/app/acciones/tipos";
import type { DatosFormulario, FilaProductoPanel } from "./tipos";

const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export interface VistaProductos {
  busqueda: string;
  /** Id de la categoría, "sin" para los que no tienen, o "" para todas. */
  categoria: string;
  /** Muestra los archivados en vez de la lista normal. */
  archivados: boolean;
}

export function leerVistaProductos(
  params: Record<string, string | string[] | undefined>,
): VistaProductos {
  return {
    busqueda: (primero(params.q) ?? "").trim().slice(0, 200),
    categoria: (primero(params.categoria) ?? "").trim().slice(0, 100),
    archivados: primero(params.ver) === "archivados",
  };
}

export function hrefProductos(vista: Partial<VistaProductos> = {}): string {
  const p = new URLSearchParams();
  if (vista.busqueda) p.set("q", vista.busqueda);
  if (vista.categoria) p.set("categoria", vista.categoria);
  if (vista.archivados) p.set("ver", "archivados");
  const q = p.toString();
  return q ? `${secciones.productos.href}?${q}` : secciones.productos.href;
}

export const hrefProducto = (id: string) => `${secciones.productos.href}/${encodeURIComponent(id)}`;
export const hrefNuevoProducto = `${secciones.productos.href}/nuevo`;
export const hrefOrdenProductos = `${secciones.productos.href}/orden`;

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** El filtro que se le pasa a listarProductosPanel. */
export function filtroProductos(vista: VistaProductos): FiltroProductosPanel {
  return {
    busqueda: vista.busqueda || undefined,
    categoriaId: vista.categoria === "sin" ? null : vista.categoria || undefined,
    estado: vista.archivados ? "archivados" : undefined,
  };
}

/** Filtra en el navegador (vista previa). Con datos reales filtra el servidor. */
export function filtrarProductos(filas: FilaProductoPanel[], vista: VistaProductos) {
  const q = sinTildes(vista.busqueda);
  return filas.filter(
    (f) =>
      (vista.archivados ? f.estado === "archivado" : f.estado !== "archivado") &&
      (!q || sinTildes(f.nombre).includes(q)) &&
      (!vista.categoria ||
        (vista.categoria === "sin" ? f.categoria === null : f.categoria?.id === vista.categoria)),
  );
}

/** "6.500", "$ 6.500,50" o "6500" → centavos. Null si no es un precio válido. */
export function leerPrecio(texto: string): Centavos | null {
  const limpio = texto.replace(/\$|\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpio)) return null;
  const [enteros, decimales = ""] = limpio.split(",");
  const centavos = Number(enteros.replace(/\./g, "")) * 100 + Number(decimales.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Centavos → "6.500" o "6.500,50", para mostrar en un campo editable. */
export function precioEnCampo(centavos: Centavos): string {
  const pesos = Math.floor(centavos / 100).toLocaleString("es-AR");
  const resto = centavos % 100;
  return resto ? `${pesos},${String(resto).padStart(2, "0")}` : pesos;
}

/** Mueve un elemento de una posición a otra, sin tocar la lista original. */
export function mover<T>(lista: readonly T[], de: number, a: number): T[] {
  const copia = [...lista];
  if (de < 0 || de >= copia.length || a < 0 || a >= copia.length) return copia;
  const [elemento] = copia.splice(de, 1);
  copia.splice(a, 0, elemento);
  return copia;
}

export type ErroresProducto = Partial<
  Record<"nombre" | "formatos" | "precioFisico" | "stock" | "precioDigital", string>
>;

/**
 * Lo mínimo para no mandar un formulario que el servidor va a rechazar. Las reglas de verdad
 * las aplica el servidor; esto solo ahorra la vuelta.
 */
export function revisarDatos(
  b: Pick<DatosFormulario, "nombre" | "fisico" | "digital">,
  textos: { precioFisico: string; stock: string; precioDigital: string },
): ErroresProducto {
  const e: ErroresProducto = {};
  if (!b.nombre.trim()) e.nombre = "Escribí el nombre.";
  if (!b.fisico && !b.digital) e.formatos = "Activá al menos un formato: físico o digital.";
  if (b.fisico) {
    const precio = leerPrecio(textos.precioFisico);
    if (precio === null || precio <= 0) e.precioFisico = "Escribí el precio, por ejemplo 6.500.";
    if (!/^\d+$/.test(textos.stock.trim())) e.stock = "Escribí cuántas unidades hay (0 o más).";
  }
  if (b.digital) {
    const precio = leerPrecio(textos.precioDigital);
    if (precio === null || precio <= 0) e.precioDigital = "Escribí el precio, por ejemplo 2.500.";
  }
  return e;
}

/** "4,2 MB", "830 KB". */
export function tamanio(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}
