import "server-only";
import {
  agregarAlCarrito,
  cambiarCantidad,
  verCarrito,
  type ItemEntrada,
  type ItemGuardado,
} from "@/core/carrito/carrito";
import { dependencias, vencerReservasAlDia } from "./servidor";

export { quitarDelCarrito, type ItemGuardado, type VistaCarrito } from "@/core/carrito/carrito";
export { COOKIE_CARRITO, codificarCarrito, decodificarCarrito } from "./carrito-cookie";

/**
 * Carrito con el catálogo real. Antes de leer stock vence las reservas vencidas (ver
 * cron/vencimiento-perezoso.ts), igual que el catálogo.
 */
export const carrito = {
  ver: async (items: ItemGuardado[]) => {
    if (items.length) await vencerReservasAlDia();
    return verCarrito(dependencias().catalogo, items);
  },
  agregar: async (items: ItemGuardado[], entrada: ItemEntrada) => {
    await vencerReservasAlDia();
    return agregarAlCarrito(dependencias().catalogo, items, entrada);
  },
  cambiarCantidad: async (items: ItemGuardado[], entrada: Required<ItemEntrada>) => {
    await vencerReservasAlDia();
    return cambiarCantidad(dependencias().catalogo, items, entrada);
  },
};
