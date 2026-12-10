import type { Centavos } from "@/core/compartido/dinero";
import type { Mes } from "@/core/compartido/fechas";

/*
 * Forma provisoria de las ediciones del mail club en el panel, mientras el Backend arma el
 * contrato. Cuando esté, estos tipos pasan a salir de app/acciones/tipos.ts.
 */

export interface EdicionPanel {
  id: string;
  /** AAAA-MM. */
  mes: Mes;
  /** Vacía si es sorpresa. */
  tematica: string;
  textoBanner: string;
  /** URL de la imagen del banner, o null. */
  banner: string | null;
  /** Null si no se vende en ese formato. */
  precioPapel: Centavos | null;
  precioDigital: Centavos | null;
  publicada: boolean;
  /** Unidades vendidas de esta edición. */
  vendidas: number;
}

export type DatosEdicion = Omit<EdicionPanel, "id" | "vendidas" | "banner"> & {
  /** Solo si se subió una imagen nueva: su ruta. Sin el campo, la imagen queda como estaba. */
  rutaBanner?: string;
};

export type CampoEdicion = "mes" | "tematica" | "textoBanner" | "precioPapel" | "precioDigital";

export type ResultadoEdicion =
  { ok: true; edicion: EdicionPanel } | { ok: false; mensaje: string; campo?: CampoEdicion };

export interface AccionesMailClub {
  crear: (datos: DatosEdicion) => Promise<ResultadoEdicion>;
  editar: (id: string, datos: DatosEdicion) => Promise<ResultadoEdicion>;
  /** Sube la imagen del banner y devuelve su ruta y URL. */
  subirBanner: (
    archivo: File,
  ) => Promise<{ ok: true; ruta: string; url: string } | { ok: false; mensaje: string }>;
}
