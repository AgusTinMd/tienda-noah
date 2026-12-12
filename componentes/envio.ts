/**
 * Opciones de envío tal como las muestran el checkout y el panel. Provisorio hasta que el Backend
 * suba la cotización con varias empresas (app/acciones/tipos.ts): ahí se adapta `opcionesDe`.
 */

export type ClaveEmpresa = "andreani" | "correo_argentino";

export const EMPRESAS: { clave: ClaveEmpresa; nombre: string }[] = [
  { clave: "andreani", nombre: "Andreani" },
  { clave: "correo_argentino", nombre: "Correo Argentino" },
];

export const nombreEmpresa = (clave: string) =>
  EMPRESAS.find((e) => e.clave === clave)?.nombre ?? clave;

export interface OpcionEnvio {
  empresa: ClaveEmpresa;
  /** Centavos. */
  costo: number;
  /** Texto libre, p. ej. "3 a 6 días hábiles". Puede venir vacío. */
  plazoEstimado: string;
}

/** La más barata; si empatan, la primera. Null si no hay ninguna. */
export function masBarata(opciones: readonly OpcionEnvio[]): OpcionEnvio | null {
  return opciones.reduce<OpcionEnvio | null>(
    (mejor, o) => (mejor === null || o.costo < mejor.costo ? o : mejor),
    null,
  );
}

/** "Tarda 3 a 6 días hábiles", o vacío si no hay plazo. */
export const textoPlazo = (plazo: string) => (plazo.trim() ? `Tarda ${plazo.trim()}` : "");
