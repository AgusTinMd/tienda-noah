import { esRutaActiva } from "@/componentes/navegacion";

export const hrefPanel = "/panel";

export type ClaveSeccion =
  | "inicio"
  | "pedidos"
  | "productos"
  | "categorias"
  | "mail-club"
  | "zonas"
  | "resenas"
  | "arrepentimientos"
  | "configuracion"
  | "datos-legales"
  | "mas";

export interface SeccionPanel {
  clave: ClaveSeccion;
  texto: string;
  href: string;
  /** Texto corto debajo del nombre, en la pantalla "Más" del celular. */
  detalle?: string;
}

const seccion = (clave: ClaveSeccion, texto: string, ruta: string, detalle?: string) => ({
  clave,
  texto,
  href: ruta ? `${hrefPanel}/${ruta}` : hrefPanel,
  detalle,
});

export const secciones = {
  inicio: seccion("inicio", "Inicio", ""),
  pedidos: seccion("pedidos", "Pedidos", "pedidos"),
  productos: seccion("productos", "Productos", "productos"),
  categorias: seccion(
    "categorias",
    "Categorías",
    "categorias",
    "Stickers, prints, pins y llaveros",
  ),
  mailClub: seccion("mail-club", "Mail club", "mail-club", "Las cartas de cada mes"),
  zonas: seccion("zonas", "Zonas de envío", "zonas", "Precios de envío por provincia y empresa"),
  resenas: seccion("resenas", "Reseñas", "resenas", "Aprobar o rechazar las nuevas"),
  arrepentimientos: seccion(
    "arrepentimientos",
    "Arrepentimientos",
    "arrepentimientos",
    "Pedidos de devolución, con plazo legal",
  ),
  configuracion: seccion(
    "configuracion",
    "Configuración",
    "configuracion",
    "Datos para transferencias y avisos",
  ),
  datosLegales: seccion(
    "datos-legales",
    "Datos legales",
    "datos-legales",
    "Términos, privacidad y devoluciones",
  ),
  mas: seccion("mas", "Más", "mas"),
} satisfies Record<string, SeccionPanel>;

/** Menú lateral de la compu: todas las secciones. */
export const seccionesLaterales: SeccionPanel[] = [
  secciones.inicio,
  secciones.pedidos,
  secciones.productos,
  secciones.categorias,
  secciones.mailClub,
  secciones.zonas,
  secciones.resenas,
  secciones.arrepentimientos,
  secciones.configuracion,
  secciones.datosLegales,
];

/** Barra de abajo del celular: lo de todos los días, y el resto en "Más". */
export const seccionesInferiores: SeccionPanel[] = [
  secciones.inicio,
  secciones.pedidos,
  secciones.productos,
  secciones.mas,
];

/** Las secciones que en el celular se abren desde "Más". */
export const seccionesDeMas: SeccionPanel[] = [
  secciones.categorias,
  secciones.mailClub,
  secciones.zonas,
  secciones.resenas,
  secciones.arrepentimientos,
  secciones.configuracion,
  secciones.datosLegales,
];

/**
 * Si el enlace de `seccion` va marcado en `ruta`. El inicio solo se marca en /panel, y "Más" se
 * marca también en las secciones que se abren desde ahí.
 */
export function esSeccionActiva(ruta: string, seccion: SeccionPanel): boolean {
  if (seccion.clave === "inicio") return ruta.replace(/\/+$/, "") === hrefPanel;
  if (seccion.clave === "mas") {
    return [seccion, ...seccionesDeMas].some((s) => esRutaActiva(ruta, s.href));
  }
  return esRutaActiva(ruta, seccion.href);
}
