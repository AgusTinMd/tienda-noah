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

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizarEmail = (email: string) => email.trim().toLowerCase();

export function emailValido(email: string): boolean {
  return email.length <= LIMITES_CUENTAS.emailMaximo && EMAIL_VALIDO.test(email);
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
