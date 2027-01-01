import type { EnviadorEmails } from "../emails/puertos";
import type { DependenciasCuentas } from "./casos-de-uso";
import { contraseniaValida, emailUtilizable, normalizarEmail } from "./reglas";
import type { UsuarioSesion } from "./tipos";

/*
 * Recuperar la contraseña y verificar el email, con links de un solo uso por email.
 * - El token va solo en el link; la base guarda su hash (si se filtra la base, no sirve).
 * - Un link nuevo anula el anterior del mismo tipo. Se borra al usarse, de forma atómica: si
 *   llegan dos usos a la vez, sirve uno solo.
 * - Pedir recuperación responde igual exista o no la cuenta, y sin esperar el envío (el
 *   tiempo de respuesta no delata si la cuenta existe).
 * - Abrir el link de verificación no lo gasta (un escáner de correo lo abre antes que la
 *   persona): se gasta al confirmar, desde un botón.
 * - Abrir el link de recuperación también verifica el email (prueba que es de quien lo abre) y
 *   cierra las demás sesiones de la cuenta.
 */

const MINUTO = 60_000;

export const TOKENS_CUENTA = {
  recuperarMs: 60 * MINUTO,
  verificarMs: 24 * 60 * MINUTO,
  /** Pedidos de link por email (o por cuenta) y por IP, en la ventana. */
  ventanaPedidosMs: 60 * MINUTO,
  pedidosPorEmail: 3,
  pedidosPorIp: 10,
} as const;

/** Tokens guardados (VerificationToken). `identificador` = "<tipo>:<email>". */
export interface TokensCuenta {
  guardar(identificador: string, hash: string, vence: Date): Promise<void>;
  buscar(hash: string): Promise<{ identificador: string; vence: Date } | null>;
  /** Borra el token con ese hash; true solo si lo borró esta llamada (uso único). */
  consumir(hash: string): Promise<boolean>;
  borrarTodos(identificador: string): Promise<void>;
}

export interface GeneradorTokensCuenta {
  /** Token aleatorio largo para el link. */
  nuevo(): string;
  /** Hash del token (SHA-256), lo único que se guarda. */
  hash(token: string): string;
}

export interface ContenidoEmailCuenta {
  asunto: string;
  html: string;
  texto: string;
}

export interface DatosEmailCuenta {
  tienda: string;
  nombre: string;
  link: string;
  /** Cuánto dura el link, en minutos. */
  minutos: number;
}

export interface PlantillasEmailCuenta {
  recuperarContrasenia(d: DatosEmailCuenta): ContenidoEmailCuenta;
  verificarEmail(d: DatosEmailCuenta): ContenidoEmailCuenta;
}

export interface DependenciasTokensCuenta extends DependenciasCuentas {
  tokens: TokensCuenta;
  generador: GeneradorTokensCuenta;
  enviador: EnviadorEmails;
  plantillas: PlantillasEmailCuenta;
  links: { recuperar(token: string): string; verificar(token: string): string };
  tienda: string;
  /**
   * Corre una tarea después de responder (en el servidor, `after` de Next). Lo que falle ahí no
   * llega a quien hizo el pedido.
   */
  enSegundoPlano(tarea: () => Promise<unknown>): void;
}

type Tipo = "recuperar" | "verificar";
const identificador = (tipo: Tipo, email: string) => `${tipo}:${email}`;

const aSesion = (u: UsuarioSesion): UsuarioSesion => ({
  id: u.id,
  email: u.email,
  nombre: u.nombre,
  rol: u.rol,
  imagen: u.imagen,
});

async function superaLimite(deps: DependenciasTokensCuenta, clave: string, maximo: number) {
  const desde = new Date(deps.reloj.ahora().getTime() - TOKENS_CUENTA.ventanaPedidosMs);
  if ((await deps.intentos.contarDesde(clave, desde)) >= maximo) return true;
  await deps.intentos.registrar(clave, deps.reloj.ahora());
  return false;
}

/** Crea el link (anulando el anterior del mismo tipo) y manda el email. */
async function mandarLink(
  deps: DependenciasTokensCuenta,
  tipo: Tipo,
  usuario: { email: string; nombre: string },
): Promise<boolean> {
  const duracion = tipo === "recuperar" ? TOKENS_CUENTA.recuperarMs : TOKENS_CUENTA.verificarMs;
  const id = identificador(tipo, usuario.email);
  const token = deps.generador.nuevo();
  await deps.tokens.borrarTodos(id);
  await deps.tokens.guardar(
    id,
    deps.generador.hash(token),
    new Date(deps.reloj.ahora().getTime() + duracion),
  );
  const datos = {
    tienda: deps.tienda,
    nombre: usuario.nombre,
    link: tipo === "recuperar" ? deps.links.recuperar(token) : deps.links.verificar(token),
    minutos: duracion / MINUTO,
  };
  const contenido =
    tipo === "recuperar"
      ? deps.plantillas.recuperarContrasenia(datos)
      : deps.plantillas.verificarEmail(datos);
  const r = await deps.enviador.enviar({ para: usuario.email, ...contenido }).catch(() => null);
  return r?.ok === true;
}

/** Email del token si existe, es de ese tipo y no venció. */
async function emailDelToken(deps: DependenciasTokensCuenta, tipo: Tipo, token: string) {
  if (typeof token !== "string" || !token) return null;
  const guardado = await deps.tokens.buscar(deps.generador.hash(token));
  if (!guardado || !guardado.identificador.startsWith(`${tipo}:`)) return null;
  if (guardado.vence <= deps.reloj.ahora()) return null;
  return guardado.identificador.slice(tipo.length + 1);
}

export type ResultadoPedidoLink =
  { ok: true } | { ok: false; error: "demasiados_intentos" | "email_invalido" };

/** Manda el link para elegir otra contraseña. Responde igual exista o no la cuenta. */
export async function pedirRecuperacion(
  deps: DependenciasTokensCuenta,
  emailCrudo: string,
  ip: string | null,
): Promise<ResultadoPedidoLink> {
  const email = normalizarEmail(emailCrudo ?? "");
  // Solo el chequeo mínimo: se busca una cuenta que ya existe, no se carga un email nuevo.
  if (!emailUtilizable(email)) return { ok: false, error: "email_invalido" };
  if (ip && (await superaLimite(deps, `recuperar:ip:${ip}`, TOKENS_CUENTA.pedidosPorIp))) {
    return { ok: false, error: "demasiados_intentos" };
  }
  if (await superaLimite(deps, `recuperar:email:${email}`, TOKENS_CUENTA.pedidosPorEmail)) {
    return { ok: false, error: "demasiados_intentos" };
  }
  const usuario = await deps.usuarios.porEmail(email);
  if (usuario) deps.enSegundoPlano(() => mandarLink(deps, "recuperar", usuario));
  return { ok: true };
}

/** Con el link: guarda la contraseña nueva, verifica el email y anula el link. */
export async function restablecerContrasenia(
  deps: DependenciasTokensCuenta,
  token: string,
  nueva: string,
): Promise<
  | { ok: true; usuario: UsuarioSesion }
  | { ok: false; error: "token_invalido" | "contrasenia_invalida" }
> {
  const email = await emailDelToken(deps, "recuperar", token);
  const usuario = email ? await deps.usuarios.porEmail(email) : null;
  if (!email || !usuario) return { ok: false, error: "token_invalido" };
  if (typeof nueva !== "string" || !contraseniaValida(nueva)) {
    return { ok: false, error: "contrasenia_invalida" };
  }
  if (!(await deps.tokens.consumir(deps.generador.hash(token)))) {
    return { ok: false, error: "token_invalido" };
  }
  const actualizado = await deps.usuarios.actualizar(usuario.id, {
    passwordHash: await deps.hasheador.hashear(nueva),
    emailVerificado: usuario.emailVerificado ?? deps.reloj.ahora(),
    // Cierra las sesiones abiertas (pudo entrar otra persona con la contraseña vieja).
    versionSesion: usuario.versionSesion + 1,
  });
  await deps.tokens.borrarTodos(identificador("recuperar", email));
  await deps.intentos.limpiar(`ingreso:email:${email}`);
  return { ok: true, usuario: aSesion(actualizado) };
}

/** Manda el link para verificar el email de la cuenta de la sesión. */
export async function pedirVerificacion(
  deps: DependenciasTokensCuenta,
  usuarioId: string,
): Promise<
  | { ok: true }
  | {
      ok: false;
      error: "no_existe" | "ya_verificado" | "demasiados_intentos" | "no_se_pudo_enviar";
    }
> {
  const usuario = await deps.usuarios.porId(usuarioId);
  if (!usuario) return { ok: false, error: "no_existe" };
  if (usuario.emailVerificado) return { ok: false, error: "ya_verificado" };
  if (await superaLimite(deps, `verificar:usuario:${usuario.id}`, TOKENS_CUENTA.pedidosPorEmail)) {
    return { ok: false, error: "demasiados_intentos" };
  }
  return (await mandarLink(deps, "verificar", usuario))
    ? { ok: true }
    : { ok: false, error: "no_se_pudo_enviar" };
}

/**
 * Si el link de verificación sirve (existe, es de verificación, no venció y su cuenta existe),
 * sin gastarlo. La página lo usa al abrirse; el link se gasta con `verificarEmail`.
 */
export async function linkDeVerificacionValido(
  deps: DependenciasTokensCuenta,
  token: string,
): Promise<{ ok: true } | { ok: false; error: "token_invalido" }> {
  const email = await emailDelToken(deps, "verificar", token);
  const usuario = email ? await deps.usuarios.porEmail(email) : null;
  return usuario ? { ok: true } : { ok: false, error: "token_invalido" };
}

/** Con el link (desde el botón "Confirmar"): marca el email como verificado y anula el link. */
export async function verificarEmail(
  deps: DependenciasTokensCuenta,
  token: string,
): Promise<{ ok: true; usuario: UsuarioSesion } | { ok: false; error: "token_invalido" }> {
  const email = await emailDelToken(deps, "verificar", token);
  const usuario = email ? await deps.usuarios.porEmail(email) : null;
  if (!email || !usuario) return { ok: false, error: "token_invalido" };
  if (!(await deps.tokens.consumir(deps.generador.hash(token)))) {
    return { ok: false, error: "token_invalido" };
  }
  const actualizado = usuario.emailVerificado
    ? usuario
    : await deps.usuarios.actualizar(usuario.id, { emailVerificado: deps.reloj.ahora() });
  await deps.tokens.borrarTodos(identificador("verificar", email));
  return { ok: true, usuario: aSesion(actualizado) };
}
