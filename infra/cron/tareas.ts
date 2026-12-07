import { createHash, timingSafeEqual } from "node:crypto";
import type { NotificadorClientes } from "@/core/notificaciones/puertos";
import {
  entregarDespachadosAntiguos,
  enviarRecordatoriosTransferencia,
  vencerReservas,
  type DependenciasPedidos,
} from "@/core/pedidos/casos-de-uso";

/**
 * Tareas programadas. Todas se pueden correr las veces que haga falta sin efectos dobles:
 * cada cambio de estado está condicionado al estado anterior y cada recordatorio se reclama
 * antes de enviarse.
 * El orden de "todas" importa: primero se vence (así no se recuerda un pedido ya cancelado).
 */
const TAREAS = {
  "vencer-reservas": vencerReservas,
  recordatorios: enviarRecordatoriosTransferencia,
  entregas: entregarDespachadosAntiguos,
} as const;

type TareaSimple = keyof typeof TAREAS;
export type TareaCron = TareaSimple | "todas";

export type DependenciasCron = DependenciasPedidos & { notificador: NotificadorClientes };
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
