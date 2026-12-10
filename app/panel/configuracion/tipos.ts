import type {
  CambiosConfiguracionEntrada,
  ErrorConfiguracionPanel,
  ResultadoGuardarConfiguracion,
} from "@/app/acciones/tipos";
import type { Configuracion } from "@/app/acciones/tipos";

export type { Configuracion, VistaConfiguracion } from "@/app/acciones/tipos";

export type AdminPanel = { nombre: string | null; email: string; sosVos: boolean };

/** Los campos del formulario que pueden tener un error. */
export type CampoConfiguracion = Exclude<keyof Configuracion, "avisosEmail" | "avisosWhatsapp">;

export type GuardarConfiguracion = (
  cambios: CambiosConfiguracionEntrada,
) => Promise<ResultadoGuardarConfiguracion>;

/** En qué campo se muestra cada error del servidor. */
export const CAMPO_DEL_ERROR: Partial<Record<ErrorConfiguracionPanel, CampoConfiguracion>> = {
  datos_bancarios_incompletos: "alias",
  alias_invalido: "alias",
  cbu_invalido: "cbu",
  titular_invalido: "titular",
  banco_invalido: "banco",
  umbral_invalido: "umbralStockBajo",
  dia_corte_invalido: "diaCorteMailClub",
  email_invalido: "emailAvisos",
  falta_email_avisos: "emailAvisos",
  telefono_invalido: "telefonoAvisos",
  falta_telefono_avisos: "telefonoAvisos",
};
