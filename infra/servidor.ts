import "server-only";
import { cliente } from "@/cliente";
import { vencerReservas } from "@/core/pedidos/casos-de-uso";
import { ejecutarTarea, type TareaCron } from "./cron/tareas";
import { crearVencimientoPerezoso } from "./cron/vencimiento-perezoso";
import { crearDependencias } from "./dependencias";
import { notificadorLog } from "./notificaciones/notificador-log";
import { crearPasarelaMercadoPago } from "./mercadopago/pasarela";
import { obtenerPrisma } from "./prisma/cliente";
import { urlPublica } from "./rutas";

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

/** Pasarela de Mercado Pago con las credenciales del entorno. Se crea al usarla. */
export function pasarelaMercadoPago() {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) throw new Error("Falta MP_ACCESS_TOKEN en el entorno (ver .env.example).");
  return crearPasarelaMercadoPago({
    accessToken,
    urlPublica: urlPublica(),
    nombreTienda: cliente.nombre,
  });
}

/** Dependencias de los casos de uso de pagos. */
export const dependenciasPagos = () => ({
  pedidos: dependencias().pedidos,
  pasarela: pasarelaMercadoPago(),
});
