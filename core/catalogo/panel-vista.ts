import type { Centavos } from "../compartido/dinero";
import type { ProductoAdmin } from "./panel-tipos";
import { FOTOS } from "./panel-reglas";

/** Publicado: se ve en la tienda. Oculto: no. Archivado: fuera de la lista normal (tiene pedidos). */
export type EstadoProductoPanel = "publicado" | "oculto" | "archivado";

export interface FilaProductoPanel {
  id: string;
  nombre: string;
  slug: string;
  categoria: { id: string; nombre: string } | null;
  /** URL de la primera foto, o null sin fotos. */
  portada: string | null;
  precioFisico: Centavos | null;
  precioDigital: Centavos | null;
  /** Unidades del formato físico; null si no tiene físico. */
  stock: number | null;
  /** Stock en el umbral de ConfigTienda o menos ("Quedan 2"); 0 es "Agotado". */
  stockBajo: boolean;
  /** Tiene formato digital sin archivos: ese formato no se vende hasta cargar uno. */
  digitalSinArchivos: boolean;
  estado: EstadoProductoPanel;
  destacado: boolean;
}

export interface FotoPanel {
  id: string;
  url: string;
  alt: string;
  orden: number;
  /** La primera es la portada. */
  portada: boolean;
}

export interface ArchivoDigitalPanel {
  id: string;
  nombre: string;
  tamanioBytes: number | null;
  /** En cuántos pedidos está. */
  enPedidos: number;
  /** False si ya está en pedidos: esos clientes lo siguen descargando. */
  sePuedeQuitar: boolean;
}

export interface ProductoPanel {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string;
  categoriaId: string | null;
  visible: boolean;
  destacado: boolean;
  estado: EstadoProductoPanel;
  archivadoEn: Date | null;
  /** En orden: la primera es la portada. */
  fotos: FotoPanel[];
  maximoFotos: number;
  fisico: { precio: Centavos; stock: number | null } | null;
  digital: { precio: Centavos; archivos: ArchivoDigitalPanel[] } | null;
  /** En cuántos pedidos aparece. */
  enPedidos: number;
  /** Sin pedidos se puede borrar; con pedidos, solo archivar. */
  sePuedeBorrar: boolean;
  /** False si algún archivo digital ya está en pedidos. */
  sePuedeQuitarDigital: boolean;
}

const estado = (p: ProductoAdmin): EstadoProductoPanel =>
  p.archivadoEn ? "archivado" : p.visible ? "publicado" : "oculto";

const enOrden = (p: ProductoAdmin) => [...p.imagenes].sort((a, b) => a.orden - b.orden);

export function filaProductoPanel(
  p: ProductoAdmin,
  categorias: ReadonlyMap<string, { id: string; nombre: string }>,
  umbralStockBajo: number,
  urlImagen: (ruta: string) => string,
): FilaProductoPanel {
  const portada = enOrden(p)[0];
  const stock = p.fisico ? p.fisico.stock : null;
  const categoria = p.categoriaId ? categorias.get(p.categoriaId) : undefined;
  return {
    id: p.id,
    nombre: p.nombre,
    slug: p.slug,
    categoria: categoria ? { id: categoria.id, nombre: categoria.nombre } : null,
    portada: portada ? urlImagen(portada.ruta) : null,
    precioFisico: p.fisico?.precio ?? null,
    precioDigital: p.digital?.precio ?? null,
    stock,
    stockBajo: stock !== null && stock <= umbralStockBajo,
    digitalSinArchivos: !!p.digital && p.digital.archivos.length === 0,
    estado: estado(p),
    destacado: p.destacado,
  };
}

export function productoPanel(
  p: ProductoAdmin,
  urlImagen: (ruta: string) => string,
): ProductoPanel {
  const archivos = p.digital?.archivos ?? [];
  return {
    id: p.id,
    nombre: p.nombre,
    slug: p.slug,
    descripcion: p.descripcion,
    categoriaId: p.categoriaId,
    visible: p.visible,
    destacado: p.destacado,
    estado: estado(p),
    archivadoEn: p.archivadoEn,
    fotos: enOrden(p).map((i, n) => ({
      id: i.id,
      url: urlImagen(i.ruta),
      alt: i.alt,
      orden: n,
      portada: n === 0,
    })),
    maximoFotos: FOTOS.maximoPorProducto,
    fisico: p.fisico,
    digital: p.digital
      ? {
          precio: p.digital.precio,
          archivos: archivos.map((a) => ({
            id: a.id,
            nombre: a.nombre,
            tamanioBytes: a.tamanioBytes,
            enPedidos: a.enPedidos,
            sePuedeQuitar: a.enPedidos === 0,
          })),
        }
      : null,
    enPedidos: p.enPedidos,
    sePuedeBorrar: p.enPedidos === 0,
    sePuedeQuitarDigital: archivos.every((a) => a.enPedidos === 0),
  };
}
