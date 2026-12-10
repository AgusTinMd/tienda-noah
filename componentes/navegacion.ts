/** Si `href` es la sección en la que está `ruta`: "/tienda" marca también "/tienda/gato-gris". */
export function esRutaActiva(ruta: string, href: string): boolean {
  const destino = href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (destino === "/") return ruta === "/";
  return ruta === destino || ruta.startsWith(`${destino}/`);
}

/**
 * El destino después de ingresar: `volver` si es una ruta de esta tienda ("/panel"), y si no
 * `porDefecto`. Rechaza otros sitios ("https://…", "//otro.com", "/\otro.com") para que el link
 * de ingreso no sirva para mandar a nadie afuera.
 */
export function destinoSeguro(volver: unknown, porDefecto: string): string {
  if (typeof volver !== "string") return porDefecto;
  if (!volver.startsWith("/") || volver.startsWith("//") || volver.includes("\\"))
    return porDefecto;
  return volver;
}
