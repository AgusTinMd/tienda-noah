"use server";

import { updateTag } from "next/cache";
import { etiquetaResenasDe, resenas } from "@/infra/resenas";
import { sesionActual } from "@/infra/sesion";
import type {
  ErrorDejarResena,
  ResenasDeProducto,
  ResultadoDejarResena,
  ResultadoMiResena,
} from "./tipos-resenas";

/* Reseñas en la tienda. Contrato en ./tipos-resenas.ts. */

const MENSAJES: Record<ErrorDejarResena, string> = {
  sin_sesion: "Ingresá a tu cuenta para dejar una reseña.",
  no_existe: "No encontramos ese producto.",
  sin_compra: "Podés dejar una reseña cuando te llegue el pedido con este producto.",
  puntaje_invalido: "Elegí de 1 a 5 estrellas.",
  texto_largo: "La reseña puede tener hasta 1000 caracteres.",
  nombre_invalido: "Poné el nombre que querés que se vea (hasta 60 caracteres).",
};

const fallo = <E extends ErrorDejarResena>(error: E) => ({
  ok: false as const,
  error,
  mensaje: MENSAJES[error],
});

const id = (v: unknown) => (typeof v === "string" ? v.slice(0, 100) : "");

/** Las aprobadas del producto, con promedio y cantidad. No pide sesión. */
export async function resenasDelProducto(productoId: string): Promise<ResenasDeProducto> {
  return resenas.publicas(id(productoId));
}

export async function miResenaDelProducto(productoId: string): Promise<ResultadoMiResena> {
  const usuario = await sesionActual();
  if (!usuario) return fallo("sin_sesion");
  return { ok: true, ...(await resenas.mia(usuario.id, id(productoId))) };
}

export async function dejarResena(datos: {
  productoId: string;
  puntaje: number;
  texto?: string;
  nombre: string;
}): Promise<ResultadoDejarResena> {
  const usuario = await sesionActual();
  if (!usuario) return fallo("sin_sesion");
  const d = (datos ?? {}) as Record<string, unknown>;
  const r = await resenas.dejar(usuario.id, {
    productoId: id(d.productoId),
    puntaje: typeof d.puntaje === "number" ? d.puntaje : Number.NaN,
    texto: typeof d.texto === "string" ? d.texto.slice(0, 5000) : "",
    nombre: typeof d.nombre === "string" ? d.nombre.slice(0, 500) : "",
  });
  if (r.ok) {
    // Si reemplazó una aprobada, deja de verse en la ficha hasta que se vuelva a moderar.
    updateTag(etiquetaResenasDe(id(d.productoId)));
    return r;
  }
  return r.campo ? { ...fallo(r.error), campo: r.campo } : fallo(r.error);
}
