"use server";

import { miCuenta } from "@/infra/mi-cuenta";
import { iniciarSesion, sesionActual } from "@/infra/sesion";
import { fallo } from "./mensajes";
import type {
  ResultadoCambiarContrasenia,
  ResultadoCambiarNombre,
  ResultadoMiPedido,
  ResultadoMisDescargas,
  ResultadoMisPedidos,
} from "./tipos";
import { paraMostrar } from "./usuario-actual";

/*
 * Mi cuenta: pedidos de la persona y sus datos. Contrato en ./tipos.ts. Todas piden sesión:
 * sin sesión devuelven sin_sesion. El link /pedido/<token> sigue andando sin cuenta.
 */

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Mis pedidos, del más nuevo al más viejo (antes vincula los de invitado con su email). */
export async function misPedidos(): Promise<ResultadoMisPedidos> {
  const u = await sesionActual();
  if (!u) return fallo("sin_sesion", "sin_sesion_cuenta");
  return { ok: true, pedidos: await miCuenta.pedidos(u.id) };
}

/**
 * Todas las descargas de la cuenta (links firmados en el momento, vencen a las 24 h), con el
 * pedido del que salen. Para la sección "Descargas", sin abrir pedido por pedido.
 */
export async function misDescargas(): Promise<ResultadoMisDescargas> {
  const u = await sesionActual();
  if (!u) return fallo("sin_sesion", "sin_sesion_cuenta");
  return { ok: true, descargas: await miCuenta.descargas(u.id) };
}

/** Detalle de un pedido de la cuenta (lo mismo que verPedido, con las descargas). */
export async function verMiPedido(token: string): Promise<ResultadoMiPedido> {
  const u = await sesionActual();
  if (!u) return fallo("sin_sesion", "sin_sesion_cuenta");
  const pedido = await miCuenta.pedido(u.id, texto(token, 200).trim());
  return pedido ? { ok: true, pedido } : fallo("no_existe", "pedido_no_existe");
}

export async function cambiarNombreCuenta(datos: {
  nombre: string;
}): Promise<ResultadoCambiarNombre> {
  const u = await sesionActual();
  if (!u) return fallo("sin_sesion", "sin_sesion_cuenta");
  const r = await miCuenta.cambiarNombre(u.id, texto((datos ?? {}).nombre, 300));
  if (!r.ok) {
    return r.error === "no_existe" ? fallo("sin_sesion", "sin_sesion_cuenta") : fallo(r.error);
  }
  // El nombre viaja en la cookie de la sesión: se emite de nuevo con el nombre nuevo.
  await iniciarSesion(r.usuario);
  return { ok: true, usuario: await paraMostrar(r.usuario) };
}

/** Cambia la contraseña con la actual. Una cuenta solo de Google no tiene: sin_contrasenia. */
export async function cambiarContraseniaCuenta(datos: {
  actual: string;
  nueva: string;
}): Promise<ResultadoCambiarContrasenia> {
  const u = await sesionActual();
  if (!u) return fallo("sin_sesion", "sin_sesion_cuenta");
  const d = (datos ?? {}) as Record<string, unknown>;
  const r = await miCuenta.cambiarContrasenia(u.id, texto(d.actual, 200), texto(d.nueva, 200));
  if (r.ok) {
    // Cambiar la contraseña cierra las demás sesiones; la de quien la cambió se reemite.
    await iniciarSesion(r.usuario);
    return { ok: true };
  }
  if (r.error === "no_existe") return fallo("sin_sesion", "sin_sesion_cuenta");
  // El campo del formulario que hay que marcar.
  if (r.error === "contrasenia_incorrecta") return { ...fallo(r.error), campo: "actual" };
  if (r.error === "contrasenia_invalida") return { ...fallo(r.error), campo: "nueva" };
  return fallo(r.error);
}
