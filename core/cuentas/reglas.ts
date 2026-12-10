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
