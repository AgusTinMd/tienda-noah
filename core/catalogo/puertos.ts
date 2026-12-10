import type { Categoria, Producto, TipoProducto } from "./tipos";

export interface CriterioBusqueda {
  categoriaSlug?: string;
  /** Texto libre: busca en nombre y descripción. */
  texto?: string;
  tipo?: TipoProducto;
}

/**
 * Lectura del catálogo. Devuelve los productos tal como están guardados, visibles u ocultos:
 * las reglas de qué se muestra y qué se vende las aplica core.
 */
export interface RepositorioCatalogo {
  listarCategorias(): Promise<Categoria[]>;
  buscarProductos(criterio: CriterioBusqueda): Promise<Producto[]>;
  obtenerPorSlug(slug: string): Promise<Producto | null>;
  obtenerPorIds(ids: readonly string[]): Promise<Producto[]>;
}

/** Datos de la configuración de la tienda que usa el catálogo. */
export interface ConfiguracionCatalogo {
  /** Día del mes hasta el cual una compra del mail club entra en la carta de ese mes. */
  diaCorteMailClub(): Promise<number>;
}
