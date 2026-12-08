import { cliente } from "@/cliente";
import type { EnlaceNav } from "@/componentes/Encabezado";

/** Secciones del menú principal. */
export const enlacesPrincipales: EnlaceNav[] = [
  { texto: "Tienda", href: "/tienda" },
  ...(cliente.modulos.mailClub ? [{ texto: "Mail club", href: "/mail-club" }] : []),
  { texto: "Sobre mí", href: "/sobre-mi" },
];

export const hrefCarrito = "/carrito";
export const hrefCuenta = "/cuenta";
