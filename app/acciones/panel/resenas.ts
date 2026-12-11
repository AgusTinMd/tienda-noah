"use server";

import { updateTag } from "next/cache";
import type { EstadoResena } from "@/core/resenas/resenas";
import { etiquetaResenasDe, resenas } from "@/infra/resenas";
import { usuarioAdmin } from "@/infra/sesion";
import type { ResultadoListaResenasPanel, ResultadoModerar } from "../tipos-resenas";

/* Moderación de reseñas (solo admin). Contrato en ../tipos-resenas.ts. */

type Error = "no_autorizado" | "no_existe" | "motivo_invalido";
const MENSAJES: Record<Error, string> = {
  no_autorizado: "Necesitás ingresar como administrador.",
  no_existe: "No encontramos esa reseña.",
  motivo_invalido: "Escribí el motivo del rechazo (hasta 300 caracteres).",
};
const fallo = <E extends Error>(error: E) => ({
  ok: false as const,
  error,
  mensaje: MENSAJES[error],
});

const ESTADOS: readonly EstadoResena[] = ["pendiente", "aprobada", "rechazada"];
const id = (v: unknown) => (typeof v === "string" ? v.slice(0, 100) : "");

export async function listarResenasPanel(
  filtro: { estado?: EstadoResena } = {},
): Promise<ResultadoListaResenasPanel> {
  if (!(await usuarioAdmin())) return fallo("no_autorizado");
  const estado = ESTADOS.includes(filtro?.estado as EstadoResena) ? filtro.estado : undefined;
  return { ok: true, resenas: await resenas.listarPanel(estado) };
}

async function moderar(
  hacer: (admin: { usuarioId: string; email: string }) => ReturnType<typeof resenas.aprobar>,
): Promise<ResultadoModerar> {
  const admin = await usuarioAdmin();
  if (!admin) return fallo("no_autorizado");
  const r = await hacer({ usuarioId: admin.id, email: admin.email });
  if (!r.ok) return fallo(r.error);
  updateTag(etiquetaResenasDe(r.productoId));
  return { ok: true };
}

export async function aprobarResena(resenaId: string): Promise<ResultadoModerar> {
  return moderar((admin) => resenas.aprobar(id(resenaId), admin));
}

export async function rechazarResena(resenaId: string, motivo: string): Promise<ResultadoModerar> {
  return moderar((admin) =>
    resenas.rechazar(id(resenaId), typeof motivo === "string" ? motivo.slice(0, 2000) : "", admin),
  );
}
