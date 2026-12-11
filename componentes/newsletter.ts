import type { DatosSuscripcionNewsletter } from "@/app/acciones/tipos";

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

/** Un email con forma de email. El servidor lo vuelve a revisar. */
const pareceEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Revisa el formulario antes de mandarlo: devuelve el error de cada campo, si hay. */
export function revisarSuscripcion(
  datos: Pick<DatosSuscripcionNewsletter, "email" | "nombre">,
): Partial<Record<CampoSuscripcion, string>> {
  const errores: Partial<Record<CampoSuscripcion, string>> = {};
  const email = datos.email.trim();
  if (!email) errores.email = "Escribí tu email.";
  else if (!pareceEmail(email)) errores.email = "Revisá el email: le falta algo, como la @.";
  if ((datos.nombre ?? "").trim().length > MAXIMO_NOMBRE_NEWSLETTER)
    errores.nombre = `Puede tener hasta ${MAXIMO_NOMBRE_NEWSLETTER} caracteres.`;
  return errores;
}
