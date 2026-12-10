"use server";

import type { ErrorCarrito as ErrorCore } from "@/core/carrito/carrito";
import { carrito, quitarDelCarrito as quitar } from "@/infra/carrito";
import { fallo } from "./mensajes";
import { carritoActual, guardarItems, leerItems } from "./sesion-carrito";
import type { Carrito, Formato, ItemCarritoEntrada, ResultadoCarrito } from "./tipos";

/*
 * Carrito del invitado, guardado en una cookie httpOnly. Contrato en ./tipos.ts.
 * Precios, stock y totales se recalculan en el servidor en cada llamada.
 */

const esFormato = (f: unknown): f is Formato => f === "fisico" || f === "digital";

function entrada(item: unknown, conCantidad: boolean) {
  const i = (item ?? {}) as Record<string, unknown>;
  const productoId = typeof i.productoId === "string" ? i.productoId.trim() : "";
  if (!productoId || productoId.length > 64 || !esFormato(i.formato)) return null;
  const cantidad = i.cantidad === undefined && !conCantidad ? 1 : i.cantidad;
  if (typeof cantidad !== "number") return null;
  return { productoId, formato: i.formato, cantidad };
}

async function resultado(
  r:
    | { ok: true; items: Awaited<ReturnType<typeof leerItems>> }
    | {
        ok: false;
        error: ErrorCore;
        stock?: number;
      },
): Promise<ResultadoCarrito> {
  if (r.ok) {
    await guardarItems(r.items);
    return { ok: true, carrito: await carritoActual(r.items) };
  }
  const actual = await carritoActual();
  if (r.error === "stock_insuficiente" && r.stock !== undefined) {
    const mensaje =
      r.stock === 0
        ? "Ese producto está agotado."
        : r.stock === 1
          ? "Queda 1 unidad de ese producto (contando las que ya tenés en el carrito)."
          : `Quedan ${r.stock} unidades de ese producto (contando las que ya tenés en el carrito).`;
    return { ok: false, error: r.error, mensaje, carrito: actual };
  }
  return { ...fallo(r.error), carrito: actual };
}

export async function verCarrito(): Promise<Carrito> {
  return carritoActual();
}

export async function agregarAlCarrito(item: ItemCarritoEntrada): Promise<ResultadoCarrito> {
  const e = entrada(item, false);
  if (!e) return { ...fallo("cantidad_invalida"), carrito: await carritoActual() };
  return resultado(await carrito.agregar(await leerItems(), e));
}

/** Cantidad 0 = quitar la línea. */
export async function cambiarCantidad(
  item: Required<ItemCarritoEntrada>,
): Promise<ResultadoCarrito> {
  const e = entrada(item, true);
  if (!e) return { ...fallo("cantidad_invalida"), carrito: await carritoActual() };
  return resultado(await carrito.cambiarCantidad(await leerItems(), e));
}

export async function quitarDelCarrito(
  item: Omit<ItemCarritoEntrada, "cantidad">,
): Promise<ResultadoCarrito> {
  const e = entrada({ ...item, cantidad: 0 }, true);
  if (!e) return { ok: true, carrito: await carritoActual() };
  const items = quitar(await leerItems(), e);
  await guardarItems(items);
  return { ok: true, carrito: await carritoActual(items) };
}
