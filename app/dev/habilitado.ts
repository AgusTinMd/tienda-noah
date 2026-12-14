/**
 * Las pantallas de /dev (catálogo de pantallas, emails, datos de muestra) son para desarrollar:
 * en el deploy de producción no existen. robots.ts ya las saca de los buscadores; esto además
 * devuelve 404. Se mira VERCEL_ENV y no NODE_ENV porque Vercel pone NODE_ENV=production
 * también en los previews (el deploy de DEV), donde sí tienen que verse.
 */
export function rutasDevHabilitadas(entorno: { NODE_ENV?: string; VERCEL_ENV?: string }): boolean {
  return entorno.VERCEL_ENV !== "production";
}
