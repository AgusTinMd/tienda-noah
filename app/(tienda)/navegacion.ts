import { cliente } from "@/cliente";
import type { EnlaceNav } from "@/componentes/Encabezado";

/** Secciones del menú principal. */
export const enlacesPrincipales: EnlaceNav[] = [
  { texto: "Tienda", href: "/tienda" },
  ...(cliente.modulos.mailClub ? [{ texto: "Mail club", href: "/mail-club" }] : []),
  { texto: "Sobre mí", href: "/sobre-mi" },
];

export const hrefCarrito = "/carrito";
export const hrefIngresar = "/ingresar";
/** El panel de administración (solo se enlaza para una cuenta admin). */
export const enlacePanel = { texto: "Panel", href: "/panel" };
export const hrefCuenta = "/cuenta";
/** Pedir el link para elegir otra contraseña. */
export const hrefRecuperar = "/recuperar";

/** Enlaces del pie: las secciones y el seguimiento sin cuenta. */
export const enlacesPie: EnlaceNav[] = [
  ...enlacesPrincipales,
  { texto: "Seguir mi pedido", href: "/pedido" },
];
