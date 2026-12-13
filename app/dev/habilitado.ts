/**
 * Las pantallas de /dev (catálogo de pantallas, emails, datos de muestra) son para desarrollar:
 * en producción no existen. robots.ts ya las saca de los buscadores; esto además devuelve 404.
 */
export function rutasDevHabilitadas(entorno: string | undefined): boolean {
  return entorno !== "production";
}
