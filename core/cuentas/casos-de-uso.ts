import type { Reloj } from "../puertos/reloj";
import type { Hasheador, RegistroIntentos, RepositorioUsuarios } from "./puertos";
import {
  contraseniaValida,
  emailUtilizable,
  emailValido,
  LIMITES_CUENTAS,
  normalizarEmail,
} from "./reglas";
import type { Rol, Usuario, UsuarioSesion } from "./tipos";

/**
 * Cuentas: email y contraseña, y Google. Diseño, secciones 6 y 7.
 * - Los errores de ingreso no dicen si el email existe.
 * - Límite de intentos por email y por IP (guardado en la base: Vercel no comparte memoria).
 * - Google se vincula por email verificado (ver `ingresarConGoogle`).
 * - El rol admin no se obtiene desde la web: lo da `asignarAdmin` (script de servidor).
 */
export interface DependenciasCuentas {
  usuarios: RepositorioUsuarios;
  intentos: RegistroIntentos;
  hasheador: Hasheador;
  reloj: Reloj;
}

export type ResultadoCuenta<E extends string> =
  { ok: true; usuario: UsuarioSesion } | { ok: false; error: E };

export type ErrorRegistro =
  | "demasiados_intentos"
  /** Ya hay una cuenta con ese email. El texto para mostrar no lo dice. */
  | "no_se_pudo_registrar";

export type ResultadoRegistro =
  | ResultadoCuenta<ErrorRegistro>
  | { ok: false; error: "datos_invalidos"; campo: "nombre" | "email" | "contrasenia" };

/** Hash de una contraseña que nadie tiene: para tardar parecido cuando el email no existe. */
const HASH_SEÑUELO = "$2b$12$2H3pAYLtGR6ZNoi9tqzLFO971prZUt1lAYGN3ibk6zD5LZyGmpS86";

const aSesion = (u: Usuario): UsuarioSesion => ({
  id: u.id,
  email: u.email,
  nombre: u.nombre,
  rol: u.rol,
  imagen: u.imagen,
});

const clave = {
  ingresoEmail: (email: string) => `ingreso:email:${email}`,
  ingresoIp: (ip: string) => `ingreso:ip:${ip}`,
  registroIp: (ip: string) => `registro:ip:${ip}`,
};

async function superaLimite(
  deps: DependenciasCuentas,
  claveIntento: string,
  ventanaMs: number,
  maximo: number,
): Promise<boolean> {
  const desde = new Date(deps.reloj.ahora().getTime() - ventanaMs);
  return (await deps.intentos.contarDesde(claveIntento, desde)) >= maximo;
}

export async function registrarse(
  deps: DependenciasCuentas,
  datos: { nombre: string; email: string; contrasenia: string },
  ip: string | null,
): Promise<ResultadoRegistro> {
  const nombre = datos.nombre.trim();
  const email = normalizarEmail(datos.email);
  if (!nombre || nombre.length > LIMITES_CUENTAS.nombreMaximo) {
    return { ok: false, error: "datos_invalidos", campo: "nombre" };
  }
  if (!emailValido(email)) return { ok: false, error: "datos_invalidos", campo: "email" };
  if (!contraseniaValida(datos.contrasenia)) {
    return { ok: false, error: "datos_invalidos", campo: "contrasenia" };
  }
  if (ip) {
    const limite = LIMITES_CUENTAS;
    if (
      await superaLimite(
        deps,
        clave.registroIp(ip),
        limite.ventanaRegistroMs,
        limite.registrosPorIp,
      )
    ) {
      return { ok: false, error: "demasiados_intentos" };
    }
    await deps.intentos.registrar(clave.registroIp(ip), deps.reloj.ahora());
  }
  if (await deps.usuarios.porEmail(email)) return { ok: false, error: "no_se_pudo_registrar" };

  const usuario = await deps.usuarios.crear({
    email,
    nombre,
    rol: "cliente",
    passwordHash: await deps.hasheador.hashear(datos.contrasenia),
    emailVerificado: null,
    imagen: null,
  });
  if (!usuario) return { ok: false, error: "no_se_pudo_registrar" };
  return { ok: true, usuario: aSesion(usuario) };
}

export async function ingresarConContrasenia(
  deps: DependenciasCuentas,
  datos: { email: string; contrasenia: string },
  ip: string | null,
): Promise<ResultadoCuenta<"credenciales_invalidas" | "demasiados_intentos">> {
  // Largo acotado: también es la clave del límite de intentos.
  const email = normalizarEmail(String(datos.email ?? "")).slice(
    0,
    LIMITES_CUENTAS.emailMaximo + 1,
  );
  const { ventanaIngresoMs, fallidosPorEmail, fallidosPorIp } = LIMITES_CUENTAS;
  if (
    (await superaLimite(deps, clave.ingresoEmail(email), ventanaIngresoMs, fallidosPorEmail)) ||
    (ip && (await superaLimite(deps, clave.ingresoIp(ip), ventanaIngresoMs, fallidosPorIp)))
  ) {
    return { ok: false, error: "demasiados_intentos" };
  }

  // Solo el chequeo mínimo: el formato estricto es para los emails nuevos, no para buscar.
  const usuario = emailUtilizable(email) ? await deps.usuarios.porEmail(email) : null;
  const hash = usuario?.passwordHash ?? HASH_SEÑUELO;
  const contrasenia = typeof datos.contrasenia === "string" ? datos.contrasenia : "";
  // Siempre se verifica un hash (el señuelo si no hay usuario), para tardar parecido.
  const coincide =
    (await deps.hasheador.verificar(contrasenia.slice(0, 200), hash)) &&
    contraseniaValida(contrasenia);
  if (usuario?.passwordHash && coincide) {
    await deps.intentos.limpiar(clave.ingresoEmail(email));
    return { ok: true, usuario: aSesion(usuario) };
  }

  const ahora = deps.reloj.ahora();
  await deps.intentos.registrar(clave.ingresoEmail(email), ahora);
  if (ip) await deps.intentos.registrar(clave.ingresoIp(ip), ahora);
  return { ok: false, error: "credenciales_invalidas" };
}

/**
 * Ingreso con Google. Vinculación:
 * - Si esa cuenta de Google ya está vinculada, entra a ese usuario (aunque cambie el email).
 * - Si no, y hay un usuario con el mismo email, se vincula: Google garantiza que el email es de
 *   quien entra. Si ese usuario no tenía el email verificado, se borra su contraseña, porque pudo
 *   haberla creado otra persona con ese email (sin verificación de email todavía), y se
 *   cierran las sesiones abiertas de esa cuenta.
 * - Si no, se crea el usuario, con el email ya verificado y sin contraseña.
 * Solo se aceptan emails que Google marca como verificados.
 */
export async function ingresarConGoogle(
  deps: DependenciasCuentas,
  perfil: {
    idGoogle: string;
    email: string;
    emailVerificado: boolean;
    nombre: string | null;
    imagen: string | null;
  },
): Promise<ResultadoCuenta<"email_no_verificado" | "datos_invalidos">> {
  const vinculado = await deps.usuarios.porCuentaGoogle(perfil.idGoogle);
  if (vinculado) return { ok: true, usuario: aSesion(vinculado) };

  const email = normalizarEmail(perfil.email ?? "");
  if (!perfil.emailVerificado) return { ok: false, error: "email_no_verificado" };
  // Google ya lo verificó: alcanza con que tenga forma de email (un Workspace puede tener
  // d'angelo@ o a!b@, que el registro con contraseña no aceptaría).
  if (!perfil.idGoogle || !emailUtilizable(email)) return { ok: false, error: "datos_invalidos" };

  const ahora = deps.reloj.ahora();
  let usuario = await deps.usuarios.porEmail(email);
  if (usuario) {
    if (!usuario.emailVerificado) {
      // Quien la registró pudo dejar una sesión abierta: se cierran todas (la de Google sale
      // con la versión nueva).
      usuario = await deps.usuarios.actualizar(usuario.id, {
        emailVerificado: ahora,
        passwordHash: null,
        imagen: usuario.imagen ?? perfil.imagen,
        versionSesion: usuario.versionSesion + 1,
      });
    }
  } else {
    usuario = await deps.usuarios.crear({
      email,
      nombre: perfil.nombre?.trim().slice(0, LIMITES_CUENTAS.nombreMaximo) || email.split("@")[0],
      rol: "cliente",
      passwordHash: null,
      emailVerificado: ahora,
      imagen: perfil.imagen,
    });
    // Carrera: otro request lo creó recién.
    usuario ??= await deps.usuarios.porEmail(email);
    if (!usuario) return { ok: false, error: "datos_invalidos" };
  }
  await deps.usuarios.vincularGoogle(usuario.id, perfil.idGoogle);
  return { ok: true, usuario: aSesion(usuario) };
}

/**
 * Da el rol admin a una cuenta existente (se corre con un script de administración, nunca desde la web).
 * Exige el email verificado (haber entrado una vez con Google): sin verificación de email,
 * cualquiera pudo registrar ese email con contraseña. `aunqueNoEsteVerificado` lo saltea a
 * propósito.
 */
export async function asignarAdmin(
  deps: Pick<DependenciasCuentas, "usuarios">,
  emailCrudo: string,
  opciones: { aunqueNoEsteVerificado?: boolean } = {},
): Promise<ResultadoCuenta<"no_existe" | "email_no_verificado">> {
  const usuario = await deps.usuarios.porEmail(normalizarEmail(emailCrudo));
  if (!usuario) return { ok: false, error: "no_existe" };
  if (!usuario.emailVerificado && !opciones.aunqueNoEsteVerificado) {
    return { ok: false, error: "email_no_verificado" };
  }
  const actualizado =
    usuario.rol === "admin" || usuario.rol === "desarrollador"
      ? usuario
      : await deps.usuarios.actualizar(usuario.id, { rol: "admin" });
  return { ok: true, usuario: aSesion(actualizado) };
}

/** Puede entrar al panel. */
export const esAdmin = (rol: Rol) => rol === "admin" || rol === "desarrollador";

/**
 * Tarea programada: borra los intentos de ingreso y registro viejos. `registrar` solo limpia
 * la clave que recibe, así que las claves que no vuelven (una IP de paso) quedarían para siempre.
 */
export async function purgarIntentosViejos(
  deps: Pick<DependenciasCuentas, "intentos" | "reloj">,
): Promise<{ borrados: number }> {
  const limite = new Date(deps.reloj.ahora().getTime() - LIMITES_CUENTAS.retencionIntentosMs);
  return { borrados: await deps.intentos.purgarAnterioresA(limite) };
}
