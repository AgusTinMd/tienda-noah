"use server";

import { ORIGENES_SUSCRIPCION, type OrigenSuscripcion } from "@/core/newsletter/suscripciones";
import { newsletter } from "@/infra/newsletter";
import { ipDelCliente } from "@/infra/sesion";
import { fallo } from "./mensajes";
import type {
  DatosSuscripcionNewsletter,
  ResultadoBajaNewsletter,
  ResultadoLinkNewsletter,
  ResultadoSuscribirNewsletter,
  ResultadoVerBajaNewsletter,
} from "./tipos";

/*
 * Newsletter: alta con doble confirmación y baja con un clic. Contrato en ./tipos.ts. Nada pide
 * sesión: el alta es por email y la confirmación y la baja van con el token del link.
 */

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function leer(datos: DatosSuscripcionNewsletter | FormData) {
  const valor = (k: string) =>
    datos instanceof FormData ? datos.get(k) : (datos as unknown as Record<string, unknown>)?.[k];
  const origen = texto(valor("origen"), 20);
  return {
    email: texto(valor("email"), 300),
    nombre: texto(valor("nombre"), 200) || null,
    origen: (origen || "portada") as OrigenSuscripcion,
  };
}

/**
 * Pide el alta y manda el email con el link de confirmación. Responde igual exista o no el
 * email. Sirve con un objeto o directo como `action` de un <form> (campos email, nombre, origen).
 */
export async function suscribirNewsletter(
  datos: DatosSuscripcionNewsletter | FormData,
): Promise<ResultadoSuscribirNewsletter> {
  const d = leer(datos ?? {});
  if (!ORIGENES_SUSCRIPCION.includes(d.origen)) return fallo("origen_invalido");
  const r = await newsletter.suscribir(d, await ipDelCliente());
  return r.ok ? { ok: true } : fallo(r.error);
}

/** Si el link de confirmación sirve, sin gastarlo (la página lo llama al abrirse). */
export async function revisarLinkNewsletter(token: string): Promise<ResultadoLinkNewsletter> {
  const r = await newsletter.linkValido(texto(token, 200));
  return r.ok ? { ok: true } : fallo(r.error, "token_newsletter_invalido");
}

/** Confirma el alta desde el botón "Confirmar" (POST). Sirve una sola vez. */
export async function confirmarNewsletter(token: string): Promise<ResultadoLinkNewsletter> {
  const r = await newsletter.confirmar(texto(token, 200));
  return r.ok ? { ok: true } : fallo(r.error, "token_newsletter_invalido");
}

/** Para la página de baja: email enmascarado y estado, sin dar de baja todavía. */
export async function verBajaNewsletter(token: string): Promise<ResultadoVerBajaNewsletter> {
  const r = await newsletter.verBaja(texto(token, 200));
  return r.ok ? r : fallo(r.error, "token_baja_invalido");
}

/** Da de baja con el token del link (botón de la página de baja). Repetirla no falla. */
export async function darDeBajaNewsletter(token: string): Promise<ResultadoBajaNewsletter> {
  const r = await newsletter.darDeBaja(texto(token, 200));
  return r.ok ? { ok: true } : fallo(r.error, "token_baja_invalido");
}
