import type { CriterioBusqueda, RepositorioCatalogo } from "../puertos";
import type { Categoria, Producto } from "../tipos";

/** Doble de prueba del repositorio de catálogo, con los datos en memoria. */
export class RepositorioCatalogoEnMemoria implements RepositorioCatalogo {
  constructor(
    public productos: Producto[] = [],
    public categorias: Categoria[] = [],
  ) {}

  async listarCategorias(): Promise<Categoria[]> {
    return [...this.categorias];
  }

  async buscarProductos(criterio: CriterioBusqueda): Promise<Producto[]> {
    const texto = criterio.texto?.toLowerCase();
    return this.productos.filter(
      (p) =>
        (!criterio.categoriaSlug || p.categoria?.slug === criterio.categoriaSlug) &&
        (!criterio.tipo || p.tipo === criterio.tipo) &&
        (!texto ||
          p.nombre.toLowerCase().includes(texto) ||
          p.descripcion.toLowerCase().includes(texto)),
    );
  }

  async obtenerPorSlug(slug: string): Promise<Producto | null> {
    return this.productos.find((p) => p.slug === slug) ?? null;
  }

  async obtenerPorIds(ids: readonly string[]): Promise<Producto[]> {
    return this.productos.filter((p) => ids.includes(p.id));
  }
}
