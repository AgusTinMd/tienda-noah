/**
 * Pedido de arrepentimiento (Res. 424/2020). Contrato propuesto para el Backend: hasta que exista
 * `solicitarArrepentimiento` en app/acciones, el formulario usa `enviarDeEjemplo`.
 */

export interface DatosArrepentimiento {
  /** Como figura en el email del pedido, p. ej. "NS-0012". */
  numeroPedido: string;
  /** El email con que se hizo la compra. */
  email: string;
  nombre: string;
  /** Opcional. */
  motivo: string;
}

export type ErrorArrepentimiento = "datos_invalidos" | "demasiados_intentos";

export type ResultadoArrepentimiento =
  | {
      ok: true;
      /** Código del trámite, el mismo que se manda por email. */
      codigo: string;
    }
  | { ok: false; error: ErrorArrepentimiento; mensaje: string };

export const MAXIMOS = { numeroPedido: 20, email: 254, nombre: 120, motivo: 1000 } as const;

export type CampoArrepentimiento = keyof DatosArrepentimiento;

/** Revisa los datos antes de mandarlos. Devuelve el error de cada campo con problemas. */
export function revisarArrepentimiento(
  datos: DatosArrepentimiento,
): Partial<Record<CampoArrepentimiento, string>> {
  const errores: Partial<Record<CampoArrepentimiento, string>> = {};
  const numero = datos.numeroPedido.trim();
  if (!numero) errores.numeroPedido = "Escribí el número de pedido. Está en el email de la compra.";
  else if (!/^[A-Za-z]{1,5}-?\d{1,8}$/.test(numero))
    errores.numeroPedido = "Escribilo como aparece en el email, por ejemplo NS-0012.";
  const email = datos.email.trim();
  if (!email) errores.email = "Escribí el email con que hiciste la compra.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAXIMOS.email)
    errores.email = "Revisá el email: falta algo, por ejemplo nombre@gmail.com.";
  if (!datos.nombre.trim()) errores.nombre = "Escribí tu nombre y apellido.";
  else if (datos.nombre.trim().length > MAXIMOS.nombre)
    errores.nombre = `Hasta ${MAXIMOS.nombre} letras.`;
  if (datos.motivo.trim().length > MAXIMOS.motivo)
    errores.motivo = `Hasta ${MAXIMOS.motivo} letras.`;
  return errores;
}

/** Solo para la maqueta: responde como lo haría el servidor, con un código de ejemplo. */
export async function enviarDeEjemplo(): Promise<ResultadoArrepentimiento> {
  await new Promise((r) => setTimeout(r, 600));
  return { ok: true, codigo: "ARR-EJEMPLO-0001" };
}
