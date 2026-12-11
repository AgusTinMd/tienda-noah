import type {
  DatosEdicionEntrada,
  ResultadoArchivoMailClub,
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
  /** Archivo digital en tres pasos: URL firmada, PUT a Storage y confirmar. */
  prepararArchivo: (id: string, nombre: string) => Promise<ResultadoArchivoMailClub>;
  confirmarArchivo: (id: string, ruta: string, nombre: string) => Promise<ResultadoEdicionPanel>;
  quitarArchivo: (id: string, archivoId: string) => Promise<ResultadoEdicionPanel>;
  /** Vuelve a leer la edición cuando una subida quedó en duda. */
  ver?: (id: string) => Promise<ResultadoEdicionPanel>;
  /** Solo para la vista previa: reemplaza el PUT a Storage. */
  enviarArchivo?: (url: string, archivo: File) => Promise<boolean>;
}
