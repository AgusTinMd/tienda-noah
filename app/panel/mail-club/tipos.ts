import type {
  DatosEdicionEntrada,
  ErrorEdicionPanel,
  ResultadoEdicionPanel,
} from "@/app/acciones/tipos";

export type { DatosEdicionEntrada, EdicionPanel, EstadoEdicion } from "@/app/acciones/tipos";

export type CampoEdicion = "mes" | "tematica" | "textoBanner" | "precioFisico" | "precioDigital";

/** En qué campo se muestra cada error del servidor. */
export const CAMPO_DEL_ERROR: Partial<Record<ErrorEdicionPanel, CampoEdicion>> = {
  mes_invalido: "mes",
  mes_repetido: "mes",
  mes_cerrado: "mes",
  tematica_larga: "tematica",
  texto_banner_largo: "textoBanner",
  precio_invalido: "precioFisico",
  sin_formatos: "precioFisico",
};

/** Las acciones de app/acciones/panel/mail-club.ts (la vista previa pasa unas simuladas). */
export interface AccionesMailClub {
  crear: (datos: DatosEdicionEntrada) => Promise<ResultadoEdicionPanel>;
  editar: (id: string, cambios: Partial<DatosEdicionEntrada>) => Promise<ResultadoEdicionPanel>;
  publicar: (id: string) => Promise<ResultadoEdicionPanel>;
  despublicar: (id: string) => Promise<ResultadoEdicionPanel>;
}
