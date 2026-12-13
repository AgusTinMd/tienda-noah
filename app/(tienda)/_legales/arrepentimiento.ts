import type { CampoArrepentimiento, DatosArrepentimiento } from "@/app/acciones/tipos";

/**
 * Botón de arrepentimiento (Res. 424/2020): la revisión en el navegador, antes de mandar. El
 * servidor (solicitarArrepentimiento) vuelve a revisar y, si algo no le cierra, devuelve el
 * `campo` para marcarlo.
 */
export type {
  CampoArrepentimiento,
  DatosArrepentimiento,
  ResultadoArrepentimiento,
} from "@/app/acciones/tipos";

export const MAXIMOS = { numeroPedido: 20, email: 254, nombre: 120, motivo: 1000 } as const;

/** Devuelve el error de cada campo con problemas. */
export function revisarArrepentimiento(
  datos: DatosArrepentimiento,
): Partial<Record<CampoArrepentimiento, string>> {
  const errores: Partial<Record<CampoArrepentimiento, string>> = {};
  const numero = datos.numeroPedido.trim();
  if (!numero) errores.numeroPedido = "Escribí el número de pedido. Está en el email de la compra.";
  else if (!/^[A-Za-z]{0,5}-?\d{1,8}$/.test(numero))
    errores.numeroPedido = "Escribilo como aparece en el email, por ejemplo NS-0012.";
  const email = datos.email.trim();
  if (!email) errores.email = "Escribí el email con que hiciste la compra.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAXIMOS.email)
    errores.email = "Revisá el email: falta algo, por ejemplo nombre@gmail.com.";
  if (!datos.nombre.trim()) errores.nombre = "Escribí tu nombre y apellido.";
  else if (datos.nombre.trim().length > MAXIMOS.nombre)
    errores.nombre = `Hasta ${MAXIMOS.nombre} letras.`;
  if ((datos.motivo ?? "").trim().length > MAXIMOS.motivo)
    errores.motivo = `Hasta ${MAXIMOS.motivo} letras.`;
  return errores;
}
