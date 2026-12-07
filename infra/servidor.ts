import "server-only";
import { vencerReservas } from "@/core/pedidos/casos-de-uso";
import { ejecutarTarea, type TareaCron } from "./cron/tareas";
import { crearVencimientoPerezoso } from "./cron/vencimiento-perezoso";
import { crearDependencias } from "./dependencias";
import { notificadorLog } from "./notificaciones/notificador-log";
import { obtenerPrisma } from "./prisma/cliente";

/** Dependencias de core armadas con la base de la app. */
export const dependencias = () => crearDependencias(obtenerPrisma());

/** Vence reservas antes de leer stock (ver cron/vencimiento-perezoso.ts). */
export const vencerReservasAlDia = crearVencimientoPerezoso({
  intervaloMs: 60_000,
  vencer: () => vencerReservas(dependencias().pedidos),
});

/** Corre una tarea programada con la base de la app y el notificador actual. */
export function ejecutarCron(tarea: TareaCron) {
  return ejecutarTarea(tarea, { ...dependencias().pedidos, notificador: notificadorLog });
}
