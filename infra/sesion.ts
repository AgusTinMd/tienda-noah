import "server-only";
import { getServerSession } from "next-auth";
import { encode } from "next-auth/jwt";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { esAdmin } from "@/core/cuentas/casos-de-uso";
import { sesionVigente } from "@/core/cuentas/reglas";
import type { UsuarioSesion } from "@/core/cuentas/tipos";
import { authOptions, DURACION_SESION_S, secretoAuth } from "./auth";
import { cookieSesion } from "./cookie-sesion";
import { crearDependenciasCuentas, crearDependenciasTokensCuenta } from "./cuentas/dependencias";
import { obtenerPrisma } from "./prisma/cliente";

export const dependenciasCuentas = () => crearDependenciasCuentas(obtenerPrisma());
export const dependenciasTokensCuenta = () => crearDependenciasTokensCuenta(obtenerPrisma());

/**
 * Usuario de la sesión (según la cookie), o null si no hay sesión. La cookie vale solo si su
 * versión de sesión es la de la cuenta (restablecer la contraseña la sube y cierra las demás) y
 * la cuenta sigue existiendo.
 */
export async function sesionActual(): Promise<UsuarioSesion | null> {
  const sesion = await getServerSession(authOptions);
  if (!sesion?.user?.id) return null;
  const usuario = await dependenciasCuentas().usuarios.porId(sesion.user.id);
  return sesionVigente(sesion.versionSesion, usuario) ? sesion.user : null;
}

/**
 * Inicia la sesión de un usuario ya autenticado (ingreso con contraseña o registro): emite la
 * misma cookie que Auth.js, así getServerSession y /api/auth/session la reconocen.
 * Solo desde acciones de servidor o route handlers.
 */
export async function iniciarSesion(usuario: UsuarioSesion): Promise<void> {
  const secret = secretoAuth();
  if (!secret) throw new Error("Falta AUTH_SECRET en el entorno (ver .env.example).");
  // La versión de sesión se lee de la base: una contraseña recién restablecida ya la subió.
  const enBase = await dependenciasCuentas().usuarios.porId(usuario.id);
  const token = await encode({
    secret,
    maxAge: DURACION_SESION_S,
    token: {
      sv: enBase?.versionSesion ?? 0,
      sub: usuario.id,
      name: usuario.nombre,
      email: usuario.email,
      picture: usuario.imagen,
      rol: usuario.rol,
    },
  });
  (await cookies()).set(cookieSesion(token, DURACION_SESION_S));
}

/** Borra la cookie con los mismos atributos con que se creó (ver cookieSesion). */
export async function cerrarSesion(): Promise<void> {
  (await cookies()).set(cookieSesion("", 0));
}

/** IP del cliente según Vercel (para el límite de intentos). */
export async function ipDelCliente(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/**
 * Usuario admin de la sesión, con el rol leído de la base (un rol quitado deja de valer en el
 * momento, aunque la cookie diga otra cosa). Null si no hay sesión o no es admin.
 */
export async function usuarioAdmin(): Promise<UsuarioSesion | null> {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const usuario = await dependenciasCuentas().usuarios.porId(sesion.id);
  if (!usuario || !esAdmin(usuario.rol)) return null;
  return {
    id: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: usuario.rol,
    imagen: usuario.imagen,
  };
}

/**
 * Para páginas y acciones del panel:
 *   const admin = await requerirAdmin();
 * Sin sesión redirige a /ingresar (con `volverA` si se pasa); con sesión pero sin rol admin
 * responde 404, para no mostrar que el panel existe.
 */
export async function requerirAdmin(volverA?: string): Promise<UsuarioSesion> {
  const sesion = await sesionActual();
  if (!sesion) {
    redirect(volverA ? `/ingresar?volver=${encodeURIComponent(volverA)}` : "/ingresar");
  }
  const admin = await usuarioAdmin();
  if (!admin) notFound();
  return admin;
}
