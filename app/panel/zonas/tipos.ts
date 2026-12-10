import type { Centavos } from "@/core/compartido/dinero";

/*
 * Forma provisoria de las zonas en el panel, mientras el Backend arma el contrato (modelo
 * ZonaEnvio). Cuando esté, estos tipos pasan a salir de app/acciones/tipos.ts.
 */

export interface ZonaPanel {
  id: string;
  nombre: string;
  /** Nombres de PROVINCIAS. */
  provincias: string[];
  /** Códigos postales de 4 dígitos (ganan sobre la provincia). */
  codigosPostales: string[];
  precio: Centavos;
  plazoEstimado: string;
  activa: boolean;
  orden: number;
}

export type DatosZona = Omit<ZonaPanel, "id" | "orden">;

export type CampoZona = "nombre" | "provincias" | "codigosPostales" | "precio" | "plazoEstimado";

export type ResultadoZona =
  { ok: true; zona: ZonaPanel } | { ok: false; mensaje: string; campo?: CampoZona };

export type ResultadoAccion = { ok: true } | { ok: false; mensaje: string };

export interface AccionesZonas {
  crear: (datos: DatosZona) => Promise<ResultadoZona>;
  editar: (id: string, datos: DatosZona) => Promise<ResultadoZona>;
  cambiarActiva: (id: string, activa: boolean) => Promise<ResultadoZona>;
  ordenar: (ids: string[]) => Promise<ResultadoAccion>;
  borrar: (id: string) => Promise<ResultadoAccion>;
}
