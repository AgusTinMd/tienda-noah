import type { Centavos } from "@/core/compartido/dinero";

/*
 * Forma provisoria de los datos de las pantallas de productos, mientras el Backend arma el
 * contrato. Cuando esté, estos tipos pasan a salir de app/acciones/tipos.ts.
 */

export interface CategoriaPanel {
  id: string;
  nombre: string;
  visible: boolean;
  /** Productos de la categoría (visibles u ocultos). */
  productos: number;
}

export interface FilaProductoPanel {
  id: string;
  nombre: string;
  slug: string;
  /** URL de la portada, o null si no tiene fotos. */
  portada: string | null;
  categoria: { id: string; nombre: string } | null;
  visible: boolean;
  destacado: boolean;
  /** Null si no se vende en físico. */
  fisico: { precio: Centavos; stock: number } | null;
  /** Null si no se vende en digital. */
  digital: { precio: Centavos; archivos: number } | null;
}

export interface FotoProducto {
  /** Ruta en el bucket público; la clave para guardar. */
  ruta: string;
  url: string;
  alt: string;
}

export interface ArchivoProducto {
  /** Null mientras es un archivo nuevo que todavía no se guardó. */
  id: string | null;
  nombre: string;
  /** Ruta en el bucket privado. */
  ruta: string;
  tamanioBytes: number | null;
}

/** Lo que el formulario edita y manda a guardar. */
export interface BorradorProducto {
  nombre: string;
  descripcion: string;
  categoriaId: string | null;
  visible: boolean;
  destacado: boolean;
  fotos: FotoProducto[];
  fisico: { precio: Centavos; stock: number } | null;
  digital: { precio: Centavos; archivos: ArchivoProducto[] } | null;
}

export interface ProductoEditable extends BorradorProducto {
  id: string;
  slug: string;
}

export type ResultadoPanel<T = object> =
  ({ ok: true } & T) | { ok: false; mensaje: string; campos?: Partial<Record<string, string>> };

/** Sube un archivo del navegador a la URL firmada que da el servidor. */
export type Subir<T> = (archivo: File) => Promise<ResultadoPanel<{ archivo: T }>>;
