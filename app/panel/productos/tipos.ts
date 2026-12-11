import type {
  DatosProductoPanelEntrada,
  CambiosProductoPanelEntrada,
  ResultadoAccionCatalogo,
  ResultadoCategoriaPanel,
  ResultadoProductoPanel,
  ResultadoSubidaPanel,
} from "@/app/acciones/tipos";

export type {
  ArchivoDigitalPanel,
  CategoriaPanel,
  FilaProductoPanel,
  FotoPanel,
  ProductoPanel,
} from "@/app/acciones/tipos";

/**
 * Las acciones que usa el formulario. La página real pasa las de app/acciones/panel/catalogo.ts;
 * la vista previa pasa unas simuladas.
 */
export interface AccionesProducto {
  crear: (datos: DatosProductoPanelEntrada) => Promise<ResultadoProductoPanel>;
  editar: (id: string, cambios: CambiosProductoPanelEntrada) => Promise<ResultadoProductoPanel>;
  publicar: (id: string) => Promise<ResultadoProductoPanel>;
  ocultar: (id: string) => Promise<ResultadoProductoPanel>;
  archivar: (id: string) => Promise<ResultadoProductoPanel>;
  restaurar: (id: string) => Promise<ResultadoProductoPanel>;
  borrar: (id: string) => Promise<ResultadoAccionCatalogo>;
  prepararFoto: (id: string) => Promise<ResultadoSubidaPanel>;
  confirmarFoto: (id: string, ruta: string) => Promise<ResultadoProductoPanel>;
  ordenarFotos: (id: string, fotoIds: string[]) => Promise<ResultadoProductoPanel>;
  quitarFoto: (id: string, fotoId: string) => Promise<ResultadoProductoPanel>;
  prepararArchivo: (id: string, nombre: string) => Promise<ResultadoSubidaPanel>;
  confirmarArchivo: (id: string, ruta: string, nombre: string) => Promise<ResultadoProductoPanel>;
  quitarArchivo: (id: string, archivoId: string) => Promise<ResultadoProductoPanel>;
  /** Vuelve a leer el producto cuando una subida o un cambio quedó en duda. */
  ver?: (id: string) => Promise<ResultadoProductoPanel>;
  /** Solo para la vista previa: reemplaza el PUT a Storage. */
  enviarArchivo?: EnviarArchivo;
}

export type EnviarArchivo = (url: string, archivo: File) => Promise<boolean>;

export interface AccionesCategorias {
  crear: (datos: { nombre: string }) => Promise<ResultadoCategoriaPanel>;
  editar: (
    id: string,
    cambios: { nombre?: string; visible?: boolean },
  ) => Promise<ResultadoCategoriaPanel>;
  borrar: (id: string) => Promise<ResultadoAccionCatalogo>;
  ordenar: (ids: string[]) => Promise<ResultadoAccionCatalogo>;
}

export type Ordenar = (ids: string[]) => Promise<ResultadoAccionCatalogo>;

/** Lo que el formulario edita con "Guardar"; fotos y archivos se guardan en el momento. */
export type DatosFormulario = Required<Omit<DatosProductoPanelEntrada, "slug">>;
