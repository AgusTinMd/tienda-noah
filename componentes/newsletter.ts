import type { DatosSuscripcionNewsletter } from "@/app/acciones/tipos";
import { errorDeEmail } from "./email";

export type {
  DatosSuscripcionNewsletter,
  OrigenSuscripcion,
  ResultadoBajaNewsletter,
  ResultadoLinkNewsletter,
  ResultadoSuscribirNewsletter,
  ResultadoVerBajaNewsletter,
} from "@/app/acciones/tipos";

export type CampoSuscripcion = "email" | "nombre";

/** El mismo máximo que guarda el servidor (NEWSLETTER.nombreMaximo). */
export const MAXIMO_NOMBRE_NEWSLETTER = 120;

/** Revisa el formulario antes de mandarlo: devuelve el error de cada campo, si hay. */
export function revisarSuscripcion(
  datos: Pick<DatosSuscripcionNewsletter, "email" | "nombre">,
): Partial<Record<CampoSuscripcion, string>> {
  const errores: Partial<Record<CampoSuscripcion, string>> = {};
  const email = errorDeEmail(datos.email);
  if (email) errores.email = email;
  if ((datos.nombre ?? "").trim().length > MAXIMO_NOMBRE_NEWSLETTER)
    errores.nombre = `Puede tener hasta ${MAXIMO_NOMBRE_NEWSLETTER} caracteres.`;
  return errores;
}
