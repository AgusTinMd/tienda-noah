"use server";

import type { ResenaPendiente, ResultadoModerar } from "@/componentes/resenas";
import { requerirAdmin } from "@/infra/sesion";

// PROVISORIO: las acciones de reseñas las está haciendo el Backend. Hasta que lleguen, no hay
// reseñas para revisar y moderar no guarda nada. Se borra al conectar las reales.

const sinConectar = {
  ok: false,
  error: "no_existe",
  mensaje: "Las reseñas todavía no están conectadas.",
} as const;

export async function resenasPendientes(): Promise<ResenaPendiente[]> {
  await requerirAdmin("/panel/resenas");
  return [];
}

export async function aprobarResena(id: string): Promise<ResultadoModerar> {
  await requerirAdmin("/panel/resenas");
  void id;
  return sinConectar;
}

export async function rechazarResena(id: string, motivo: string): Promise<ResultadoModerar> {
  await requerirAdmin("/panel/resenas");
  void id;
  void motivo;
  return sinConectar;
}
