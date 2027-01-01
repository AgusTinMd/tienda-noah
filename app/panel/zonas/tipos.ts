import type {
  DatosZonaEntrada,
  ErrorZonaPanel,
  ResultadoAccionZona,
  ResultadoZonaPanel,
} from "@/app/acciones/tipos";

export type { DatosZonaEntrada, FalloZona, ZonaPanel } from "@/app/acciones/tipos";

/** "precio" y "plazoEstimado" van en la fila de su empresa; "empresas", sobre todas. */
export type CampoZona =
  "nombre" | "provincias" | "codigosPostales" | "precio" | "plazoEstimado" | "empresas";

/** En qué campo se muestra cada error del servidor. */
export const CAMPO_DEL_ERROR: Partial<Record<ErrorZonaPanel, CampoZona>> = {
  falta_nombre: "nombre",
  nombre_largo: "nombre",
  precio_invalido: "precio",
  plazo_largo: "plazoEstimado",
  sin_tarifas: "empresas",
  empresa_invalida: "empresas",
  provincia_invalida: "provincias",
  sin_cobertura: "provincias",
  codigo_invalido: "codigosPostales",
  codigo_en_otra_zona: "codigosPostales",
};

/** Las acciones de app/acciones/panel/zonas.ts (la vista previa pasa unas simuladas). */
export interface AccionesZonas {
  crear: (datos: DatosZonaEntrada) => Promise<ResultadoZonaPanel>;
  editar: (id: string, cambios: Partial<DatosZonaEntrada>) => Promise<ResultadoZonaPanel>;
  activar: (id: string) => Promise<ResultadoZonaPanel>;
  pausar: (id: string) => Promise<ResultadoZonaPanel>;
  borrar: (id: string) => Promise<ResultadoAccionZona>;
  ordenar: (ids: string[]) => Promise<ResultadoAccionZona>;
}
