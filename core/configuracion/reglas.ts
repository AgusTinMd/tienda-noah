import { emailValido } from "../cuentas/reglas";
import type { Configuracion } from "./tipos";

export const CONFIGURACION = {
  /** Lo que tiene la tienda antes de que Noah cargue nada. */
  porDefecto: {
    alias: "",
    cbu: "",
    titular: "",
    banco: "",
    umbralStockBajo: 3,
    diaCorteMailClub: 20,
    emailAvisos: "",
    telefonoAvisos: "",
    avisosWhatsapp: false,
  } satisfies Configuracion,
  maxTitular: 100,
  maxBanco: 60,
  maxUmbralStockBajo: 999,
  /** Hasta el 28, para que todos los meses lo tengan. */
  maxDiaCorte: 28,
} as const;

const digitos = (texto: string) => [...texto].map(Number);

/** Dígito verificador de un bloque del CBU (algoritmo del BCRA). */
function verificador(numeros: number[], pesos: number[]): number {
  const suma = numeros.reduce((total, n, i) => total + n * pesos[i], 0);
  return (10 - (suma % 10)) % 10;
}

/**
 * CBU o CVU: 22 dígitos en dos bloques. El 8.º dígito verifica el banco y la sucursal; el 22.º,
 * la cuenta.
 */
export function cbuValido(cbu: string): boolean {
  if (!/^\d{22}$/.test(cbu)) return false;
  const d = digitos(cbu);
  return (
    verificador(d.slice(0, 7), [7, 1, 3, 9, 7, 1, 3]) === d[7] &&
    verificador(d.slice(8, 21), [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3]) === d[21]
  );
}

/** Alias de CBU: de 6 a 20 caracteres, letras sin acentos, números, puntos y guiones. */
export function aliasValido(alias: string): boolean {
  return /^[A-Za-z0-9.-]{6,20}$/.test(alias);
}

/** El mismo criterio que en las cuentas (ver core/cuentas/reglas.ts). */
export { emailValido };

/** Teléfono de 8 a 15 dígitos; se aceptan espacios, guiones, paréntesis y un + adelante. */
export function telefonoValido(telefono: string): boolean {
  if (!/^\+?[\d\s()-]+$/.test(telefono)) return false;
  const cantidad = telefono.replace(/\D/g, "").length;
  return cantidad >= 8 && cantidad <= 15;
}

/** Para la auditoría y los logs: nunca el CBU entero. */
export function enmascararCbu(cbu: string): string {
  return cbu ? `…${cbu.slice(-4)}` : "(vacío)";
}

export type ProblemaConfiguracion =
  | "datos_bancarios_incompletos"
  | "alias_invalido"
  | "cbu_invalido"
  | "titular_invalido"
  | "banco_invalido"
  | "umbral_invalido"
  | "dia_corte_invalido"
  | "email_invalido"
  | "telefono_invalido"
  | "falta_telefono_avisos";

const enteroEntre = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;

export function validarConfiguracion(c: Configuracion): ProblemaConfiguracion | null {
  const bancarios = [c.alias, c.cbu, c.titular].filter((v) => v !== "").length;
  if (bancarios !== 0 && bancarios !== 3) return "datos_bancarios_incompletos";
  if (bancarios === 3) {
    if (!aliasValido(c.alias)) return "alias_invalido";
    if (!cbuValido(c.cbu)) return "cbu_invalido";
    if (c.titular.length > CONFIGURACION.maxTitular) return "titular_invalido";
  }
  if (c.banco.length > CONFIGURACION.maxBanco) return "banco_invalido";
  if (!enteroEntre(c.umbralStockBajo, 0, CONFIGURACION.maxUmbralStockBajo)) {
    return "umbral_invalido";
  }
  if (!enteroEntre(c.diaCorteMailClub, 1, CONFIGURACION.maxDiaCorte)) return "dia_corte_invalido";
  if (c.emailAvisos && !emailValido(c.emailAvisos)) return "email_invalido";
  if (c.telefonoAvisos && !telefonoValido(c.telefonoAvisos)) return "telefono_invalido";
  if (c.avisosWhatsapp && !c.telefonoAvisos) return "falta_telefono_avisos";
  return null;
}

/** Qué campo del formulario marcar para cada problema. */
export function campoDelProblema(
  problema: ProblemaConfiguracion,
  c: Pick<Configuracion, "alias" | "cbu" | "titular">,
): keyof Configuracion {
  switch (problema) {
    case "datos_bancarios_incompletos":
      return !c.alias ? "alias" : !c.cbu ? "cbu" : "titular";
    case "alias_invalido":
      return "alias";
    case "cbu_invalido":
      return "cbu";
    case "titular_invalido":
      return "titular";
    case "banco_invalido":
      return "banco";
    case "umbral_invalido":
      return "umbralStockBajo";
    case "dia_corte_invalido":
      return "diaCorteMailClub";
    case "email_invalido":
      return "emailAvisos";
    case "telefono_invalido":
    case "falta_telefono_avisos":
      return "telefonoAvisos";
  }
}
