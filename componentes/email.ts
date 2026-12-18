import { emailUtilizable, emailValido, LIMITES_CUENTAS } from "@/core/cuentas/reglas";

/**
 * Revisión del email en el navegador, con la misma regla que el servidor (core/cuentas/reglas):
 * - "nuevo": `emailValido`, para un email que se guarda (registro, checkout, newsletter,
 *   arrepentimiento, email de avisos del panel).
 * - "existente": `emailUtilizable`, para buscar una cuenta (ingresar, pedir otra contraseña): una
 *   cuenta vieja o de Google puede tener un email que hoy no pasaría la regla de los nuevos.
 * El servidor lo vuelve a revisar igual.
 */
export type ReglaEmail = "nuevo" | "existente";

export const EMAIL_MAXIMO = LIMITES_CUENTAS.emailMaximo;

const EJEMPLO = "nombre@gmail.com";

/** El error del email, o `undefined` si está bien. `vacio` es el texto para cuando no escribió nada. */
export function errorDeEmail(
  valor: string,
  { regla = "nuevo", vacio = "Escribí tu email." }: { regla?: ReglaEmail; vacio?: string } = {},
): string | undefined {
  const email = valor.trim();
  if (!email) return vacio;
  if (email.length > EMAIL_MAXIMO) return `El email puede tener hasta ${EMAIL_MAXIMO} caracteres.`;
  if (regla === "nuevo" ? emailValido(email) : emailUtilizable(email)) return undefined;

  if (/\s/.test(email)) return "Sacale los espacios al email.";
  const partes = email.split("@");
  if (partes.length === 1) return `Le falta la @. Tiene que ser como ${EJEMPLO}.`;
  if (partes.length > 2) return `Tiene más de una @. Dejá una sola, como en ${EJEMPLO}.`;
  const [usuario, dominio] = partes;
  if (!usuario) return `Falta lo que va antes de la @, como en ${EJEMPLO}.`;
  if (!dominio) return `Falta lo que va después de la @, como en ${EJEMPLO}.`;
  if (regla === "nuevo" && !/\.[a-z]{2,}$/i.test(dominio))
    return "Falta el final del email, como .com o .com.ar.";
  return `Revisá el email: usá solo letras, números y . _ - + ' antes de la @, y un dominio como gmail.com después.`;
}
