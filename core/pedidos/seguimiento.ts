/** Empresa con la que se despacha si Noah no indica otra. */
export const EMPRESA_POR_DEFECTO = "Andreani";

/**
 * Link de seguimiento por empresa (en minúsculas), con `{numero}` donde va el número. Vacío por
 * ahora: el formato del link de Andreani no está confirmado y queda para su tarea. Al cargarlo
 * acá, el link aparece solo en la vista del comprador y en el panel.
 */
export const PLANTILLAS_SEGUIMIENTO: Readonly<Record<string, string>> = {};

/** Link para seguir el envío, o null si no hay número o la empresa no tiene link conocido. */
export function urlSeguimiento(
  empresa: string | null,
  numero: string | null,
  plantillas: Readonly<Record<string, string>> = PLANTILLAS_SEGUIMIENTO,
): string | null {
  if (!numero) return null;
  const plantilla = plantillas[(empresa ?? EMPRESA_POR_DEFECTO).trim().toLowerCase()];
  return plantilla ? plantilla.replace("{numero}", encodeURIComponent(numero)) : null;
}
