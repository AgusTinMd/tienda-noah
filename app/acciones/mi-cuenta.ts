"use server";

import { esAdmin } from "@/core/cuentas/casos-de-uso";
import { miCuenta } from "@/infra/mi-cuenta";
import { dependenciasCuentas, iniciarSesion, sesionActual } from "@/infra/sesion";
import { fallo } from "./mensajes";
import type {
  ResultadoCambiarContrasenia,
  ResultadoCambiarNombre,
  ResultadoMiPedido,
  ResultadoMisPedidos,
} from "./tipos";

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
  const enBase = await dependenciasCuentas().usuarios.porId(r.usuario.id);
  return {
    ok: true,
    usuario: {
      nombre: r.usuario.nombre,
      email: r.usuario.email,
      rol: r.usuario.rol,
      imagen: r.usuario.imagen,
      esAdmin: esAdmin(r.usuario.rol),
      emailVerificado: !!enBase?.emailVerificado,
    },
  };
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
  if (r.ok) return { ok: true };
  return r.error === "no_existe" ? fallo("sin_sesion", "sin_sesion_cuenta") : fallo(r.error);
}
