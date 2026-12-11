"use server";

import {
  ingresarConContrasenia,
  registrarse as registrar,
  esAdmin,
} from "@/core/cuentas/casos-de-uso";
import type { UsuarioSesion } from "@/core/cuentas/tipos";
import * as links from "@/core/cuentas/tokens";
import {
  cerrarSesion,
  dependenciasCuentas,
  dependenciasTokensCuenta,
  iniciarSesion,
  ipDelCliente,
  sesionActual as sesion,
} from "@/infra/sesion";
import { fallo, MENSAJES } from "./mensajes";
import type {
  CampoCuenta,
  ResultadoConfirmarEmail,
  ResultadoCuenta,
  ResultadoPedirLink,
  ResultadoRestablecer,
  UsuarioActual,
} from "./tipos";

/*
 * Cuenta: email y contraseña (y la sesión de Google). Contrato en ./tipos.ts.
 */

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * Lo que ven las pantallas. `emailVerificado` se lee de la base en cada llamada (no de la cookie),
 * así cambia apenas se confirma el email.
 */
async function paraMostrar(u: UsuarioSesion): Promise<UsuarioActual> {
  const enBase = await dependenciasCuentas().usuarios.porId(u.id);
  return {
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    imagen: u.imagen,
    esAdmin: esAdmin(u.rol),
    emailVerificado: !!enBase?.emailVerificado,
  };
}

const MENSAJE_CAMPO: Record<CampoCuenta, string> = {
  nombre: MENSAJES.nombre_invalido,
  email: MENSAJES.email_invalido,
  contrasenia: MENSAJES.contrasenia_invalida,
};

export async function sesionActual(): Promise<UsuarioActual | null> {
  const u = await sesion();
  if (!u) return null;
  // Una cookie de una cuenta que ya no existe no cuenta como sesión.
  if (!(await dependenciasCuentas().usuarios.porId(u.id))) return null;
  return paraMostrar(u);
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
    return { ok: true, usuario: await paraMostrar(r.usuario) };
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
  return { ok: true, usuario: await paraMostrar(r.usuario) };
}

export async function salir(): Promise<void> {
  await cerrarSesion();
}

export async function ingresoConGoogleDisponible(): Promise<boolean> {
  return !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

// ─────────────────────────── Recuperar contraseña y verificar email ───────────────────────────

/** Manda el link para elegir otra contraseña. Responde igual exista o no la cuenta. */
export async function pedirRecuperacionContrasenia(datos: {
  email: string;
}): Promise<ResultadoPedirLink> {
  const r = await links.pedirRecuperacion(
    dependenciasTokensCuenta(),
    texto((datos ?? {}).email, 300),
    await ipDelCliente(),
  );
  return r.ok ? { ok: true } : fallo(r.error);
}

/** Con el token del link: guarda la contraseña nueva e inicia la sesión. */
export async function restablecerContrasenia(datos: {
  token: string;
  contrasenia: string;
}): Promise<ResultadoRestablecer> {
  const d = (datos ?? {}) as Record<string, unknown>;
  const r = await links.restablecerContrasenia(
    dependenciasTokensCuenta(),
    texto(d.token, 200),
    texto(d.contrasenia, 200),
  );
  if (!r.ok) return fallo(r.error);
  await iniciarSesion(r.usuario);
  return { ok: true, usuario: await paraMostrar(r.usuario) };
}

/** Manda el link para confirmar el email de la cuenta de la sesión. */
export async function pedirVerificacionEmail(): Promise<ResultadoPedirLink> {
  const u = await sesion();
  if (!u) return fallo("sin_sesion");
  const r = await links.pedirVerificacion(dependenciasTokensCuenta(), u.id);
  return r.ok ? { ok: true } : fallo(r.error === "no_existe" ? "sin_sesion" : r.error);
}

/**
 * Si el link de /verificar-email/[token] sirve, sin gastarlo: la página lo usa al abrirse para
 * mostrar el botón "Confirmar" o el aviso de link vencido.
 */
export async function revisarLinkConfirmarEmail(token: string): Promise<ResultadoConfirmarEmail> {
  const r = await links.linkDeVerificacionValido(dependenciasTokensCuenta(), texto(token, 200));
  return r.ok ? { ok: true } : fallo(r.error);
}

/**
 * Con el token del link: marca el email como confirmado y gasta el link. No inicia sesión. Se
 * llama desde el botón "Confirmar" (POST), nunca al abrir la página.
 */
export async function confirmarEmail(token: string): Promise<ResultadoConfirmarEmail> {
  const r = await links.verificarEmail(dependenciasTokensCuenta(), texto(token, 200));
  return r.ok ? { ok: true } : fallo(r.error);
}
