import type { Fallo } from "@/app/acciones/tipos";

// Contrato PROVISORIO del newsletter, armado con datos de prueba mientras el Backend hace las
// acciones. Cuando llegue el real, estos tipos se reemplazan por los de app/acciones/tipos.ts.

export type CampoSuscripcion = "email" | "nombre";

/** Alta (doble opt-in): si sale bien, se manda el email para confirmar. */
export type ResultadoSuscribir =
  | { ok: true }
  | (Fallo<"email_invalido" | "nombre_invalido" | "demasiados_intentos"> & {
      campo?: CampoSuscripcion;
    });

/** Revisa el link de confirmación sin gastarlo (un escáner de links no lo invalida). */
export type ResultadoRevisarConfirmacion = { ok: true; email: string } | Fallo<"token_invalido">;

/** Confirma la suscripción y gasta el link. */
export type ResultadoConfirmarSuscripcion = { ok: true } | Fallo<"token_invalido">;

/** Baja con un clic, desde el link de cualquier envío. */
export type ResultadoBaja = { ok: true; email: string } | Fallo<"token_invalido">;

/** Volver a suscribirse desde la página de baja, con el mismo link. */
export type ResultadoVolverASuscribir = { ok: true } | Fallo<"token_invalido">;

export interface DatosSuscripcion {
  email: string;
  /** Opcional: vacío si no lo escribió. */
  nombre: string;
}

export const MAXIMO_NOMBRE_NEWSLETTER = 80;

/** Un email con forma de email. El servidor lo vuelve a revisar. */
const pareceEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Revisa el formulario antes de mandarlo: devuelve el error de cada campo, si hay. */
export function revisarSuscripcion(
  datos: DatosSuscripcion,
): Partial<Record<CampoSuscripcion, string>> {
  const errores: Partial<Record<CampoSuscripcion, string>> = {};
  const email = datos.email.trim();
  if (!email) errores.email = "Escribí tu email.";
  else if (!pareceEmail(email)) errores.email = "Revisá el email: le falta algo, como la @.";
  if (datos.nombre.trim().length > MAXIMO_NOMBRE_NEWSLETTER)
    errores.nombre = `Puede tener hasta ${MAXIMO_NOMBRE_NEWSLETTER} caracteres.`;
  return errores;
}
