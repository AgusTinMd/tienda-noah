import { esAdmin } from "@/core/cuentas/casos-de-uso";
import type { UsuarioSesion } from "@/core/cuentas/tipos";
import { dependenciasCuentas } from "@/infra/sesion";
import type { UsuarioActual } from "./tipos";

/**
 * Lo que ven las pantallas del usuario de la sesión. El rol, `emailVerificado` y
 * `tieneContrasenia` se leen de la base en cada llamada (no de la cookie), así cambian en el
 * momento: quien recibe el rol de admin ve el panel sin volver a ingresar, y quien lo pierde deja
 * de verlo. Si la cuenta ya no está en la base, queda como cliente.
 */
export async function paraMostrar(u: UsuarioSesion): Promise<UsuarioActual> {
  const enBase = await dependenciasCuentas().usuarios.porId(u.id);
  const rol = enBase?.rol ?? "cliente";
  return {
    nombre: u.nombre,
    email: u.email,
    rol,
    imagen: u.imagen,
    esAdmin: esAdmin(rol),
    emailVerificado: !!enBase?.emailVerificado,
    tieneContrasenia: !!enBase?.passwordHash,
  };
}
