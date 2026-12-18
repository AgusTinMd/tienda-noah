/**
 * Etiquetas de los datos cacheados con "use cache" + cacheTag. Las acciones que cambian esos
 * datos llaman a updateTag con la misma etiqueta para que la próxima visita lea lo nuevo.
 */

/** Ediciones del mail club y día de corte (banner de la portada). */
export const ETIQUETA_MAIL_CLUB = "mail-club";

/** Datos de las páginas legales (términos, privacidad, cambios y devoluciones, arrepentimiento). */
export const ETIQUETA_DATOS_LEGALES = "datos-legales";
