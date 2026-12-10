import type { Centavos } from "../compartido/dinero";
import type { Reloj } from "../puertos/reloj";
import type { TipoProducto } from "./tipos";

/*
 * Panel de catálogo: lo que Noah carga y edita (productos, formatos, fotos, archivos digitales y
 * categorías). Los productos del mail club tienen su propio panel: acá no se listan ni se tocan.
 */

/** Quién hace el cambio (va a la auditoría). */
export interface AdminCatalogo {
  usuarioId: string;
  email: string;
}

export interface ArchivoDigitalAdmin {
  id: string;
  nombre: string;
  /** Ruta en el bucket privado. */
  ruta: string;
  tamanioBytes: number | null;
  /** En cuántos pedidos está: si es más de 0, no se puede quitar. */
  enPedidos: number;
}

export interface ImagenAdmin {
  id: string;
  /** Ruta en el bucket público `imagenes`. */
  ruta: string;
  alt: string;
  orden: number;
}

/** Un producto tal como lo guarda la base, con lo que el panel necesita. */
export interface ProductoAdmin {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  categoriaId: string | null;
  visible: boolean;
  destacado: boolean;
  orden: number;
  tipo: TipoProducto;
  /** Archivado: no está en la tienda ni en la lista normal del panel, pero se guarda por sus pedidos. */
  archivadoEn: Date | null;
  imagenes: ImagenAdmin[];
  fisico: { precio: Centavos; stock: number | null } | null;
  digital: { precio: Centavos; archivos: ArchivoDigitalAdmin[] } | null;
  /** En cuántos pedidos aparece (de cualquier estado). */
  enPedidos: number;
  creadoEn: Date;
}

export interface CategoriaAdmin {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
  visible: boolean;
  /** Productos que tiene (archivados incluidos). */
  productos: number;
}

export interface DatosNuevoProducto {
  slug: string;
  nombre: string;
  descripcion: string;
  categoriaId: string | null;
  visible: boolean;
  destacado: boolean;
  orden: number;
  fisico: { precio: Centavos; stock: number } | null;
  digital: { precio: Centavos } | null;
}

/** Cambios de un producto. `fisico` o `digital` en null quitan ese formato. */
export type CambiosProducto = Partial<
  Omit<DatosNuevoProducto, "orden"> & { archivadoEn: Date | null }
>;

export interface DatosCategoria {
  nombre: string;
  slug: string;
  visible: boolean;
}

/** Un registro de auditoría: quién cambió qué, y cuándo. */
export interface CambioCatalogo {
  entidad: "producto" | "categoria";
  /** Null si lo que se borró ya no existe. */
  entidadId: string;
  /** "crear", "editar", "publicar", "ocultar", "archivar", "restaurar", "borrar", "ordenar"... */
  accion: string;
  /** Texto corto para leer: "Print café: precio físico $6.500 → $7.000". */
  detalle: string;
  admin: AdminCatalogo;
  en: Date;
}

export interface FiltroProductosAdmin {
  categoriaId?: string | null;
  /** Busca en el nombre y el slug, sin distinguir mayúsculas ni acentos. */
  texto?: string;
  /** Por defecto, los no archivados (publicados y ocultos). */
  estado?: "todos" | "publicados" | "ocultos" | "archivados";
}

/** Base del catálogo para el panel. Cada método es una operación atómica. */
export interface RepositorioPanelCatalogo {
  /** Productos normales (sin los del mail club), por `orden`. */
  listarProductos(): Promise<ProductoAdmin[]>;
  obtenerProducto(id: string): Promise<ProductoAdmin | null>;
  slugDeProductoEnUso(slug: string, exceptoId?: string): Promise<boolean>;
  crearProducto(datos: DatosNuevoProducto): Promise<ProductoAdmin>;
  /** Aplica los cambios; un formato en null se borra (con sus archivos, si es el digital). */
  actualizarProducto(id: string, cambios: CambiosProducto): Promise<ProductoAdmin>;
  borrarProducto(id: string): Promise<void>;
  /** Pone `orden` = posición en la lista. */
  ordenarProductos(ids: readonly string[]): Promise<void>;

  agregarImagen(productoId: string, imagen: { ruta: string; alt: string }): Promise<ImagenAdmin>;
  quitarImagen(imagenId: string): Promise<void>;
  ordenarImagenes(productoId: string, ids: readonly string[]): Promise<void>;

  agregarArchivo(
    productoId: string,
    archivo: { nombre: string; ruta: string; tamanioBytes: number },
  ): Promise<ArchivoDigitalAdmin>;
  quitarArchivo(archivoId: string): Promise<void>;

  listarCategorias(): Promise<CategoriaAdmin[]>;
  slugDeCategoriaEnUso(slug: string, exceptoId?: string): Promise<boolean>;
  crearCategoria(datos: DatosCategoria & { orden: number }): Promise<CategoriaAdmin>;
  actualizarCategoria(id: string, cambios: Partial<DatosCategoria>): Promise<CategoriaAdmin>;
  borrarCategoria(id: string): Promise<void>;
  ordenarCategorias(ids: readonly string[]): Promise<void>;

  registrarCambio(cambio: CambioCatalogo): Promise<void>;
}

export type BucketCatalogo = "imagenes" | "privado";

/** Storage para las fotos (bucket público) y los archivos digitales (bucket privado). */
export interface AlmacenCatalogo {
  /** URL firmada para que el navegador suba un archivo nuevo a esa ruta. */
  urlDeSubida(bucket: BucketCatalogo, ruta: string): Promise<string>;
  /** Tamaño y primeros bytes; null si no existe. */
  leerInicio(
    bucket: BucketCatalogo,
    ruta: string,
    cantidad: number,
  ): Promise<{ tamanioBytes: number; inicio: Uint8Array } | null>;
  borrar(bucket: BucketCatalogo, ruta: string): Promise<void>;
}

export interface DependenciasPanelCatalogo {
  repositorio: RepositorioPanelCatalogo;
  almacen: AlmacenCatalogo;
  reloj: Reloj;
  /** Parte aleatoria de las rutas nuevas (letras, números, "_" y "-"). */
  aleatorio: () => string;
}
