import { esAdmin } from "@/core/cuentas/casos-de-uso";
import type { UsuarioSesion } from "@/core/cuentas/tipos";
import { dependenciasCuentas } from "@/infra/sesion";
import type { UsuarioActual } from "./tipos";

/**
 * Lo que ven las pantallas del usuario de la sesión. `emailVerificado` y `tieneContrasenia` se
 * leen de la base en cada llamada (no de la cookie), así cambian en el momento.
 */
export async function paraMostrar(u: UsuarioSesion): Promise<UsuarioActual> {
  const enBase = await dependenciasCuentas().usuarios.porId(u.id);
  return {
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    imagen: u.imagen,
    esAdmin: esAdmin(u.rol),
    emailVerificado: !!enBase?.emailVerificado,
    tieneContrasenia: !!enBase?.passwordHash,
  };
}
