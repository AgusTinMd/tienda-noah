/** Mes en formato AAAA-MM, por ejemplo "2026-12". */
export type Mes = string;

export interface FechaCalendario {
  anio: number;
  /** 1 a 12. */
  mes: number;
  dia: number;
}

/** Argentina usa UTC-3 todo el año (sin horario de verano). */
const DESFASE_ARGENTINA_MS = -3 * 60 * 60 * 1000;

export function fechaEnArgentina(instante: Date): FechaCalendario {
  const local = new Date(instante.getTime() + DESFASE_ARGENTINA_MS);
  return { anio: local.getUTCFullYear(), mes: local.getUTCMonth() + 1, dia: local.getUTCDate() };
}

export function formatoMes(anio: number, mes: number): Mes {
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

export function sumarMeses(mes: Mes, cantidad: number): Mes {
  const [anio, numero] = mes.split("-").map(Number);
  const indice = anio * 12 + (numero - 1) + cantidad;
  return formatoMes(Math.floor(indice / 12), (indice % 12) + 1);
}
