const MINUTO = 60_000;

export const LIMITES_CUENTAS = {
  contraseniaMinima: 8,
  /** bcrypt solo usa los primeros 72 bytes: más largo no se acepta, para no engañar. */
  contraseniaMaximaBytes: 72,
  nombreMaximo: 120,
  emailMaximo: 254,
  /** Ingresos fallidos: por email (cualquier IP) y por IP (cualquier email), en la ventana. */
  ventanaIngresoMs: 15 * MINUTO,
  fallidosPorEmail: 5,
  fallidosPorIp: 20,
  /** Registros por IP en la ventana. */
  ventanaRegistroMs: 60 * MINUTO,
  registrosPorIp: 5,
  /** Cuánto se guardan los intentos: pasado esto no cuentan para ninguna ventana y se borran. */
  retencionIntentosMs: 24 * 60 * MINUTO,
} as const;

/*
 * Un email común: antes de la @, letras, números, punto, guion, guion bajo, + y apóstrofo
 * (d'angelo@...: no sirve para inyectar en un mailto ni en HTML escapado); después, un
 * dominio con letras, números y guiones, y un final de al menos dos letras. Deja afuera lo que el
 * estándar permite pero nadie usa (?, &, =, #, /, %, comillas...): esos caracteres sirven para
 * inyectar parámetros en un mailto: o en un link (p. ej. "a?bcc=x@y.com") cuando el panel
 * muestra el email, y para meter cabeceras en un email. Es para los datos nuevos: registro,
 * checkout, newsletter, arrepentimiento, cambio de email y email de avisos. Para buscar una cuenta
 * o confiar en el email que verificó Google, `emailUtilizable`.
 */
const PARTE_LOCAL = "[a-z0-9_+'-]+(?:\\.[a-z0-9_+'-]+)*";
const ETIQUETA = "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?";
const EMAIL_VALIDO = new RegExp(`^${PARTE_LOCAL}@(?:${ETIQUETA}\\.)+[a-z]{2,}$`, "i");

export const normalizarEmail = (email: string) => email.trim().toLowerCase();

export function emailValido(email: string): boolean {
  return email.length <= LIMITES_CUENTAS.emailMaximo && EMAIL_VALIDO.test(email);
}

// Una @ con algo a cada lado y nada de espacios ni caracteres de control (\s, U+0000-U+001F, U+007F).
const FORMA_DE_EMAIL = /^[^@\s\u0000-\u001f\u007f]+@[^@\s\u0000-\u001f\u007f]+$/;

/**
 * Chequeo mínimo, para lo que no es un dato nuevo: buscar la cuenta al ingresar o al pedir otra
 * contraseña (una cuenta vieja o de Google puede tener un email que hoy no pasaría
 * `emailValido`), y el email que Google ya verificó (un Workspace puede tener formas raras). Una
 * sola @, sin espacios ni caracteres de control, y hasta 254 caracteres.
 */
export function emailUtilizable(email: string): boolean {
  return email.length <= LIMITES_CUENTAS.emailMaximo && FORMA_DE_EMAIL.test(email);
}

export function contraseniaValida(contrasenia: string): boolean {
  return (
    contrasenia.length >= LIMITES_CUENTAS.contraseniaMinima &&
    new TextEncoder().encode(contrasenia).length <= LIMITES_CUENTAS.contraseniaMaximaBytes
  );
}

/**
 * Si una sesión (cookie) sigue valiendo: la versión que lleva tiene que ser la de la cuenta.
 * Las cookies de antes de que existiera la versión no la traen y cuentan como versión 0.
 */
export function sesionVigente(
  versionDeLaCookie: unknown,
  usuario: { versionSesion: number } | null,
): boolean {
  if (!usuario) return false;
  const version = versionDeLaCookie === undefined ? 0 : versionDeLaCookie;
  return version === usuario.versionSesion;
}
