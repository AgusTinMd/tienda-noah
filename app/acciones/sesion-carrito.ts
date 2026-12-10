import "server-only";
import { cookies } from "next/headers";
import {
  COOKIE_CARRITO,
  carrito as carritoServidor,
  codificarCarrito,
  decodificarCarrito,
  type ItemGuardado,
} from "@/infra/carrito";
import type { Carrito } from "./tipos";
import { paraMostrar } from "./vista-carrito";

/** Ítems del carrito del invitado, leídos de su cookie (saneados). */
export async function leerItems(): Promise<ItemGuardado[]> {
  return decodificarCarrito((await cookies()).get(COOKIE_CARRITO.nombre)?.value);
}

/** Guarda el carrito en la cookie (solo desde acciones de servidor). Vacío: la borra. */
export async function guardarItems(items: ItemGuardado[]): Promise<void> {
  const almacen = await cookies();
  if (items.length === 0) {
    almacen.delete(COOKIE_CARRITO.nombre);
    return;
  }
  almacen.set(COOKIE_CARRITO.nombre, codificarCarrito(items), COOKIE_CARRITO.opciones);
}

/** Carrito actual, recalculado, en la forma del contrato. */
export async function carritoActual(items?: ItemGuardado[]): Promise<Carrito> {
  return paraMostrar(
    await carritoServidor.ver(items ?? (await leerItems())),
    process.env.SUPABASE_URL,
  );
}
