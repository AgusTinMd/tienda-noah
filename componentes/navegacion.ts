/** Si `href` es la sección en la que está `ruta`: "/tienda" marca también "/tienda/gato-gris". */
export function esRutaActiva(ruta: string, href: string): boolean {
  const destino = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (destino === "/") return ruta === "/";
  return ruta === destino || ruta.startsWith(`${destino}/`);
}
