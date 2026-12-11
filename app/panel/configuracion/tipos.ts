import type {
  CambiosConfiguracionEntrada,
  CampoConfiguracion,
  ResultadoGuardarConfiguracion,
} from "@/app/acciones/tipos";

export type { CampoConfiguracion, Configuracion, VistaConfiguracion } from "@/app/acciones/tipos";

export type AdminPanel = { nombre: string | null; email: string; sosVos: boolean };

/** Los campos que se pueden marcar con un error (el interruptor no tiene). */
export type CampoConError = Exclude<CampoConfiguracion, "avisosWhatsapp">;

export type GuardarConfiguracion = (
  cambios: CambiosConfiguracionEntrada,
) => Promise<ResultadoGuardarConfiguracion>;
