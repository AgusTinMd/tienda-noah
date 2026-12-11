"use server";

import type {
  ResultadoBaja,
  ResultadoConfirmarSuscripcion,
  ResultadoRevisarConfirmacion,
  ResultadoVolverASuscribir,
} from "@/componentes/newsletter";

// PROVISORIO: las acciones del newsletter las está haciendo el Backend. Hasta que lleguen, estas
// responden que el link no sirve, sin tocar la base. Se borran al conectar las reales.

const sinConectar = {
  ok: false,
  error: "token_invalido",
  mensaje: "El newsletter todavía no está conectado.",
} as const;

export async function revisarConfirmacionNewsletter(
  token: string,
): Promise<ResultadoRevisarConfirmacion> {
  void token;
  return sinConectar;
}

export async function confirmarNewsletter(token: string): Promise<ResultadoConfirmarSuscripcion> {
  void token;
  return sinConectar;
}

export async function bajaNewsletter(token: string): Promise<ResultadoBaja> {
  void token;
  return sinConectar;
}

export async function volverANewsletter(token: string): Promise<ResultadoVolverASuscribir> {
  void token;
  return sinConectar;
}
