import type {
  AlmacenCatalogo,
  ArchivoDigitalAdmin,
  BucketCatalogo,
  CambioCatalogo,
  CambiosProducto,
  CategoriaAdmin,
  DatosCategoria,
  DatosNuevoProducto,
  ImagenAdmin,
  ProductoAdmin,
  RepositorioPanelCatalogo,
} from "../panel-tipos";

/** Doble de prueba del repositorio del panel de catálogo. */
export class RepositorioPanelCatalogoEnMemoria implements RepositorioPanelCatalogo {
  productos = new Map<string, ProductoAdmin>();
  categorias = new Map<string, Omit<CategoriaAdmin, "productos">>();
  cambios: CambioCatalogo[] = [];
  private n = 0;
  private id = (prefijo: string) => `${prefijo}${++this.n}`;

  /** Agrega un producto ya existente (por ejemplo, uno del mail club o con pedidos). */
  sembrar(p: Partial<ProductoAdmin> & { nombre: string }): ProductoAdmin {
    const producto: ProductoAdmin = {
      id: this.id("p"),
      slug: p.nombre.toLowerCase().replace(/\s+/g, "-"),
      descripcion: "",
      categoriaId: null,
      visible: true,
      destacado: false,
      orden: this.productos.size,
      tipo: "normal",
      archivadoEn: null,
      imagenes: [],
      fisico: null,
      digital: null,
      enPedidos: 0,
      creadoEn: new Date("2026-12-01T12:00:00Z"),
      ...p,
    };
    this.productos.set(producto.id, producto);
    return producto;
  }

  private copia = (p: ProductoAdmin): ProductoAdmin => structuredClone(p);

  private obtener(id: string): ProductoAdmin {
    const p = this.productos.get(id);
    if (!p) throw new Error(`No existe ${id}`);
    return p;
  }

  async listarProductos() {
    return [...this.productos.values()]
      .filter((p) => p.tipo === "normal")
      .sort((a, b) => a.orden - b.orden)
      .map(this.copia);
  }

  async obtenerProducto(id: string) {
    const p = this.productos.get(id);
    return p ? this.copia(p) : null;
  }

  async slugDeProductoEnUso(slug: string, exceptoId?: string) {
    return [...this.productos.values()].some((p) => p.slug === slug && p.id !== exceptoId);
  }

  async crearProducto(d: DatosNuevoProducto) {
    const p = this.sembrar({
      ...d,
      fisico: d.fisico,
      digital: d.digital ? { precio: d.digital.precio, archivos: [] } : null,
      creadoEn: new Date("2026-12-10T12:00:00Z"),
    });
    return this.copia(p);
  }

  async actualizarProducto(id: string, c: CambiosProducto) {
    const p = this.obtener(id);
    const { fisico, digital, ...resto } = c;
    Object.assign(p, resto);
    if (fisico !== undefined) p.fisico = fisico;
    if (digital !== undefined) {
      p.digital = digital ? { precio: digital.precio, archivos: p.digital?.archivos ?? [] } : null;
    }
    return this.copia(p);
  }

  async borrarProducto(id: string) {
    this.productos.delete(id);
  }

  async ordenarProductos(ids: readonly string[]) {
    ids.forEach((id, i) => (this.obtener(id).orden = i));
  }

  async agregarImagen(productoId: string, imagen: { ruta: string; alt: string }) {
    const p = this.obtener(productoId);
    const nueva: ImagenAdmin = { id: this.id("img"), ...imagen, orden: p.imagenes.length };
    p.imagenes.push(nueva);
    return { ...nueva };
  }

  async quitarImagen(imagenId: string) {
    for (const p of this.productos.values()) {
      p.imagenes = p.imagenes.filter((i) => i.id !== imagenId);
    }
  }

  async ordenarImagenes(productoId: string, ids: readonly string[]) {
    const p = this.obtener(productoId);
    p.imagenes = ids.map((id, orden) => ({ ...p.imagenes.find((i) => i.id === id)!, orden }));
  }

  async agregarArchivo(
    productoId: string,
    a: { nombre: string; ruta: string; tamanioBytes: number },
  ) {
    const p = this.obtener(productoId);
    const nuevo: ArchivoDigitalAdmin = { id: this.id("arch"), ...a, enPedidos: 0 };
    p.digital!.archivos.push(nuevo);
    return { ...nuevo };
  }

  async quitarArchivo(archivoId: string) {
    for (const p of this.productos.values()) {
      if (p.digital) p.digital.archivos = p.digital.archivos.filter((a) => a.id !== archivoId);
    }
  }

  async listarCategorias() {
    return [...this.categorias.values()]
      .sort((a, b) => a.orden - b.orden)
      .map((c) => ({
        ...c,
        productos: [...this.productos.values()].filter((p) => p.categoriaId === c.id).length,
      }));
  }

  async slugDeCategoriaEnUso(slug: string, exceptoId?: string) {
    return [...this.categorias.values()].some((c) => c.slug === slug && c.id !== exceptoId);
  }

  private conConteo = async (id: string) =>
    (await this.listarCategorias()).find((c) => c.id === id)!;

  async crearCategoria(d: DatosCategoria & { orden: number }) {
    const id = this.id("cat");
    this.categorias.set(id, { id, ...d });
    return this.conConteo(id);
  }

  async actualizarCategoria(id: string, cambios: Partial<DatosCategoria>) {
    Object.assign(this.categorias.get(id)!, cambios);
    return this.conConteo(id);
  }

  async borrarCategoria(id: string) {
    this.categorias.delete(id);
  }

  async ordenarCategorias(ids: readonly string[]) {
    ids.forEach((id, i) => (this.categorias.get(id)!.orden = i));
  }

  async registrarCambio(cambio: CambioCatalogo) {
    this.cambios.push(cambio);
  }
}

/** Storage simulado: guarda tamaño y primeros bytes de lo que "subió" el navegador. */
export class AlmacenCatalogoFalso implements AlmacenCatalogo {
  archivos = new Map<string, Uint8Array>();
  borrados: string[] = [];

  subir(bucket: BucketCatalogo, ruta: string, contenido: Uint8Array) {
    this.archivos.set(`${bucket}/${ruta}`, contenido);
  }

  async urlDeSubida(bucket: BucketCatalogo, ruta: string) {
    return `https://storage.test/subir/${bucket}/${ruta}`;
  }

  async leerInicio(bucket: BucketCatalogo, ruta: string, cantidad: number) {
    const a = this.archivos.get(`${bucket}/${ruta}`);
    return a ? { tamanioBytes: a.length, inicio: a.slice(0, cantidad) } : null;
  }

  async borrar(bucket: BucketCatalogo, ruta: string) {
    this.borrados.push(`${bucket}/${ruta}`);
    this.archivos.delete(`${bucket}/${ruta}`);
  }
}
