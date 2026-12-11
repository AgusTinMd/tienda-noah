import { REGLAS_CONTRASENIA } from "@/app/acciones/tipos";

export type ErroresContrasenia = Partial<Record<"contrasenia" | "repetida", string>>;

const bytes = (texto: string) => new TextEncoder().encode(texto).length;

/** Las mismas reglas del registro, más que las dos coincidan. El servidor vuelve a revisarla. */
export function revisarContraseniaNueva(contrasenia: string, repetida: string): ErroresContrasenia {
  const e: ErroresContrasenia = {};
  if (contrasenia.length < REGLAS_CONTRASENIA.minimo)
    e.contrasenia = `Tiene que tener al menos ${REGLAS_CONTRASENIA.minimo} caracteres.`;
  else if (bytes(contrasenia) > REGLAS_CONTRASENIA.maximoBytes)
    e.contrasenia = "Es demasiado larga. Probá con una más corta.";
  if (!e.contrasenia && repetida !== contrasenia)
    e.repetida = "No coincide con la contraseña de arriba.";
  return e;
}
