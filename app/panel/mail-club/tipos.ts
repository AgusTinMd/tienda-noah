import type {
  DatosEdicionEntrada,
  ResultadoBannerMailClub,
  ResultadoEdicionPanel,
} from "@/app/acciones/tipos";

export type {
  CampoEdicion,
  DatosEdicionEntrada,
  EdicionPanel,
  EstadoEdicion,
} from "@/app/acciones/tipos";

/** Las acciones de app/acciones/panel/mail-club.ts (la vista previa pasa unas simuladas). */
export interface AccionesMailClub {
  crear: (datos: DatosEdicionEntrada) => Promise<ResultadoEdicionPanel>;
  editar: (id: string, cambios: Partial<DatosEdicionEntrada>) => Promise<ResultadoEdicionPanel>;
  publicar: (id: string) => Promise<ResultadoEdicionPanel>;
  despublicar: (id: string) => Promise<ResultadoEdicionPanel>;
  prepararBanner: () => Promise<ResultadoBannerMailClub>;
  /** Solo para la vista previa: reemplaza el PUT a Storage. */
  enviarArchivo?: (url: string, archivo: File) => Promise<boolean>;
}
