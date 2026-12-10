/*
 * Forma provisoria de la configuración del panel, mientras el Backend arma el contrato.
 * Cuando esté, estos tipos pasan a salir de app/acciones/tipos.ts.
 */

export interface ConfiguracionPanel {
  transferencia: { alias: string; cbu: string; titular: string; banco: string };
  avisos: { email: string; whatsapp: boolean; telefono: string };
  umbralStockBajo: number;
}

export interface AdminPanel {
  nombre: string;
  email: string;
}

export type CampoConfiguracion =
  "alias" | "cbu" | "titular" | "banco" | "email" | "telefono" | "umbralStockBajo";

export type ResultadoConfiguracion =
  | { ok: true; configuracion: ConfiguracionPanel }
  | { ok: false; mensaje: string; campos?: Partial<Record<CampoConfiguracion, string>> };

export type GuardarConfiguracion = (datos: ConfiguracionPanel) => Promise<ResultadoConfiguracion>;
