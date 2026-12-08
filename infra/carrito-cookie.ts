import { itemsDelCarrito, leerCarritoGuardado, type ItemGuardado } from "@/core/carrito/carrito";

/**
 * Carrito del invitado en una cookie httpOnly. No lleva nada secreto ni confiable: solo la lista
 * de ítems (producto, formato, cantidad y precio visto). Lo que venga se sanea y todo se
 * recalcula en el servidor, así que editarla a mano no cambia precios ni stock.
 */
export const COOKIE_CARRITO = {
  nombre: "carrito",
  opciones: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    /** 30 días. */
    maxAge: 60 * 60 * 24 * 30,
  },
};

export function codificarCarrito(items: ItemGuardado[]): string {
  return Buffer.from(JSON.stringify(itemsDelCarrito(items))).toString("base64url");
}

export function decodificarCarrito(valor: string | undefined): ItemGuardado[] {
  if (!valor) return [];
  try {
    return leerCarritoGuardado(JSON.parse(Buffer.from(valor, "base64url").toString("utf8")));
  } catch {
    return [];
  }
}
