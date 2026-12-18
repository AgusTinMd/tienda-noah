import { createHash, timingSafeEqual } from "node:crypto";
import {
  enviarArrepentimientosPendientes,
  type DependenciasArrepentimiento,
} from "@/core/arrepentimiento/arrepentimiento";
import { purgarIntentosViejos } from "@/core/cuentas/casos-de-uso";
import type { RegistroIntentos } from "@/core/cuentas/puertos";
import { reintentarEmails, type DependenciasEmails } from "@/core/emails/casos-de-uso";
import {
  entregarDespachadosAntiguos,
  enviarRecordatoriosTransferencia,
  vencerReservas,
  type DependenciasPedidos,
} from "@/core/pedidos/casos-de-uso";

export type DependenciasCron = DependenciasPedidos & {
  emails: DependenciasEmails;
  intentos: RegistroIntentos;
  arrepentimientos: DependenciasArrepentimiento;
};

/**
 * Tareas programadas. Todas se pueden correr las veces que haga falta sin efectos dobles:
 * cada cambio de estado está condicionado al estado anterior, cada recordatorio se reclama
 * antes de pedirse y cada email tiene una marca por pedido y tipo.
 * El orden de "todas" importa: primero se vence (así no se recuerda un pedido ya cancelado) y
 * los emails van al final, para reintentar también los que fallaron en esta misma corrida.
 */
const TAREAS = {
  "vencer-reservas": (d: DependenciasCron) => vencerReservas(d),
  recordatorios: (d: DependenciasCron) => enviarRecordatoriosTransferencia(d),
  entregas: (d: DependenciasCron) => entregarDespachadosAntiguos(d),
  emails: (d: DependenciasCron) => reintentarEmails(d.emails),
  intentos: (d: DependenciasCron) => purgarIntentosViejos(d),
  // Emails del botón de arrepentimiento que no salieron (la norma pide mandarlos dentro de 24 h).
  arrepentimientos: (d: DependenciasCron) => enviarArrepentimientosPendientes(d.arrepentimientos),
} as const;

type TareaSimple = keyof typeof TAREAS;
export type TareaCron = TareaSimple | "todas";

export type ResultadoCron = Partial<
  Record<TareaSimple, Record<string, number> | { error: string }>
>;

export function esTareaCron(valor: string): valor is TareaCron {
  return valor === "todas" || Object.hasOwn(TAREAS, valor);
}

export async function ejecutarTarea(
  tarea: TareaCron,
  deps: DependenciasCron,
): Promise<ResultadoCron> {
  const nombres = tarea === "todas" ? (Object.keys(TAREAS) as TareaSimple[]) : [tarea];
  const resultado: ResultadoCron = {};
  for (const nombre of nombres) {
    try {
      resultado[nombre] = await TAREAS[nombre](deps);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      console.error(`[cron] Falló la tarea ${nombre}:`, error);
      resultado[nombre] = { error: mensaje };
    }
  }
  return resultado;
}

/** Largo mínimo del secreto: uno corto se adivina. */
const LARGO_MINIMO_SECRETO = 16;

const resumen = (texto: string) => createHash("sha256").update(texto).digest();

/**
 * Valida el encabezado `Authorization: Bearer <CRON_SECRET>` (el que manda Vercel Cron).
 * Compara en tiempo constante. Sin secreto configurado no autoriza nada.
 */
export function autorizado(encabezado: string | null, secreto: string | undefined): boolean {
  if (!secreto || secreto.length < LARGO_MINIMO_SECRETO || !encabezado) return false;
  return timingSafeEqual(resumen(encabezado), resumen(`Bearer ${secreto}`));
}
