import type { Centavos } from "../compartido/dinero";
import type { Mes } from "../compartido/fechas";

export type TipoProducto = "normal" | "mail_club";
export type Formato = "fisico" | "digital";

export interface Categoria {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
  visible: boolean;
}

export interface ImagenProducto {
  ruta: string;
  alt: string;
  orden: number;
}

export interface FormatoFisico {
  precio: Centavos;
  /** Unidades disponibles. Null = sin límite (mail club). */
  stock: number | null;
}

export interface FormatoDigital {
  precio: Centavos;
  /** Tiene al menos un archivo cargado. Sin archivo, el formato digital no se vende. */
  tieneArchivo: boolean;
}

export interface EdicionMailClub {
  mes: Mes;
  tematica: string;
  textoBanner: string;
  imagenBanner: string | null;
  /**
   * Publicada: la dueña la dejó lista para vender. Se vende solo si además le corresponde por
   * fecha (ver `edicionVigente`). Puede haber varias publicadas a la vez (la actual y la siguiente).
   */
  activa: boolean;
}

export interface Producto {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  categoria: Categoria | null;
  imagenes: ImagenProducto[];
  visible: boolean;
  destacado: boolean;
  orden: number;
  tipo: TipoProducto;
  formatoFisico: FormatoFisico | null;
  formatoDigital: FormatoDigital | null;
  /** Solo en productos de tipo mail_club. */
  edicionMailClub: EdicionMailClub | null;
  creadoEn: Date;
}

export interface Disponibilidad {
  disponible: boolean;
  /** Unidades que quedan. Null = sin límite. */
  stock: number | null;
}
