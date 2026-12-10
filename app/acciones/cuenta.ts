"use server";

import {
  ingresarConContrasenia,
  registrarse as registrar,
  esAdmin,
} from "@/core/cuentas/casos-de-uso";
import type { UsuarioSesion } from "@/core/cuentas/tipos";
import {
  cerrarSesion,
  dependenciasCuentas,
  iniciarSesion,
  ipDelCliente,
  sesionActual as sesion,
} from "@/infra/sesion";
import { fallo, MENSAJES } from "./mensajes";
import type { CampoCuenta, ResultadoCuenta, UsuarioActual } from "./tipos";

/*
 * Cuenta: email y contraseña (y la sesión de Google). Contrato en ./tipos.ts.
 */

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

const paraMostrar = (u: UsuarioSesion): UsuarioActual => ({
  nombre: u.nombre,
  email: u.email,
  rol: u.rol,
  imagen: u.imagen,
  esAdmin: esAdmin(u.rol),
});

const MENSAJE_CAMPO: Record<CampoCuenta, string> = {
  nombre: MENSAJES.nombre_invalido,
  email: MENSAJES.email_invalido,
  contrasenia: MENSAJES.contrasenia_invalida,
};

export async function sesionActual(): Promise<UsuarioActual | null> {
  const u = await sesion();
  return u ? paraMostrar(u) : null;
}

export async function registrarse(datos: {
  nombre: string;
  email: string;
  contrasenia: string;
}): Promise<ResultadoCuenta> {
  const d = (datos ?? {}) as Record<string, unknown>;
  const r = await registrar(
    dependenciasCuentas(),
    {
      nombre: texto(d.nombre, 200),
      email: texto(d.email, 300),
      contrasenia: texto(d.contrasenia, 200),
    },
    await ipDelCliente(),
  );
  if (r.ok) {
    await iniciarSesion(r.usuario);
    return { ok: true, usuario: paraMostrar(r.usuario) };
  }
  if (r.error === "datos_invalidos") {
    return { ok: false, error: r.error, campo: r.campo, mensaje: MENSAJE_CAMPO[r.campo] };
  }
  return fallo(r.error);
}

export async function ingresar(datos: {
  email: string;
  contrasenia: string;
}): Promise<ResultadoCuenta> {
  const d = (datos ?? {}) as Record<string, unknown>;
  const r = await ingresarConContrasenia(
    dependenciasCuentas(),
    { email: texto(d.email, 300), contrasenia: texto(d.contrasenia, 200) },
    await ipDelCliente(),
  );
  if (!r.ok) return fallo(r.error);
  await iniciarSesion(r.usuario);
  return { ok: true, usuario: paraMostrar(r.usuario) };
}

export async function salir(): Promise<void> {
  await cerrarSesion();
}

export async function ingresoConGoogleDisponible(): Promise<boolean> {
  return !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}
