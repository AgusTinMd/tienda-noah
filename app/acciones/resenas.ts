"use server";

import { resenas } from "@/infra/resenas";
import { sesionActual } from "@/infra/sesion";
import type { DatosResena, ResenasDeProducto, ResultadoDejarResena } from "./tipos-resenas";

/* Reseñas en la tienda. Contrato en ./tipos-resenas.ts. */

type ErrorDejar = Exclude<ResultadoDejarResena, { ok: true }>["error"];
const MENSAJES: Record<ErrorDejar, string> = {
  sin_sesion: "Ingresá a tu cuenta para dejar una reseña.",
  datos_invalidos: "Revisá la reseña.",
  no_entregado: "Podés dejar la reseña cuando te llegue el pedido.",
  ya_resenado: "Ya dejaste una reseña de este producto.",
};
const MENSAJES_CAMPO = {
  puntaje: "Elegí de 1 a 5 estrellas.",
  texto: "La reseña tiene que tener entre 10 y 1000 caracteres.",
} as const;

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Las aprobadas del producto, con promedio y cantidad. No pide sesión. */
export async function resenasDelProducto(productoId: string): Promise<ResenasDeProducto> {
  return resenas.publicas(texto(productoId, 100));
}

export async function dejarResena(datos: DatosResena): Promise<ResultadoDejarResena> {
  const usuario = await sesionActual();
  if (!usuario) return { ok: false, error: "sin_sesion", mensaje: MENSAJES.sin_sesion };
  const d = (datos ?? {}) as unknown as Record<string, unknown>;
  const r = await resenas.dejar(usuario.id, {
    pedidoToken: texto(d.pedidoToken, 200),
    productoId: texto(d.productoId, 100),
    puntaje: typeof d.puntaje === "number" ? d.puntaje : Number.NaN,
    texto: texto(d.texto, 5000),
  });
  if (r.ok) return r;
  if (r.error === "datos_invalidos") {
    return { ok: false, error: r.error, campo: r.campo, mensaje: MENSAJES_CAMPO[r.campo] };
  }
  return { ok: false, error: r.error, mensaje: MENSAJES[r.error] };
}
