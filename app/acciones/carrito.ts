"use server";

import type { Carrito, ItemCarritoEntrada, ResultadoCarrito } from "./tipos";

/*
 * Carrito del invitado. Contrato en ./tipos.ts. Implementación: PR del carrito.
 */

const PENDIENTE = "Acción del carrito todavía sin implementar (PR del carrito).";

export async function verCarrito(): Promise<Carrito> {
  throw new Error(PENDIENTE);
}

export async function agregarAlCarrito(item: ItemCarritoEntrada): Promise<ResultadoCarrito> {
  void item;
  throw new Error(PENDIENTE);
}

/** Cantidad 0 = quitar la línea. */
export async function cambiarCantidad(
  item: Required<ItemCarritoEntrada>,
): Promise<ResultadoCarrito> {
  void item;
  throw new Error(PENDIENTE);
}

export async function quitarDelCarrito(
  item: Omit<ItemCarritoEntrada, "cantidad">,
): Promise<ResultadoCarrito> {
  void item;
  throw new Error(PENDIENTE);
}
