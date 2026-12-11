import type { EstadoPedido } from "@/app/acciones/tipos";

/**
 * El último pedido abierto de este navegador, para no perderlo si la persona vuelve de Mercado
 * Pago con "atrás" (el carrito ya está vacío y no tiene el link). Se guarda al crear el pedido y
 * cada vez que se abre su página mientras siga abierto; se olvida cuando deja de estarlo.
 *
 * El token ya viaja en la URL del pedido y en el historial: guardarlo en este mismo navegador no
 * expone nada nuevo. Vence solo a las 48 horas, lo que dura la reserva.
 */
export interface UltimoPedido {
  token: string;
  numero: string;
  /** Cuándo se guardó, en ms. */
  guardado: number;
}

export const CLAVE = "noah:ultimo-pedido";
export const VIGENCIA_MS = 48 * 60 * 60 * 1000;

/** Los estados en que todavía hay algo que hacer: pagar, o esperar que se revise el pago. */
export const abierto = (estado: EstadoPedido) =>
  estado === "pendiente_pago" || estado === "en_revision";

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Navegación privada o almacenamiento bloqueado: se sigue sin recordar.
    return null;
  }
}

export function recordarPedido(
  pedido: { token: string; numero: string },
  ahora = Date.now(),
  almacen = almacenDelNavegador(),
) {
  try {
    const valor: UltimoPedido = { token: pedido.token, numero: pedido.numero, guardado: ahora };
    almacen?.setItem(CLAVE, JSON.stringify(valor));
  } catch {
    // Sin lugar o bloqueado: no es grave, solo no se recuerda.
  }
}

export function leerUltimoPedido(
  ahora = Date.now(),
  almacen = almacenDelNavegador(),
): UltimoPedido | null {
  try {
    const crudo = almacen?.getItem(CLAVE);
    if (!crudo) return null;
    const v = JSON.parse(crudo) as Partial<UltimoPedido>;
    const valido =
      typeof v.token === "string" &&
      v.token.length > 0 &&
      typeof v.numero === "string" &&
      typeof v.guardado === "number" &&
      ahora - v.guardado < VIGENCIA_MS;
    if (!valido) {
      almacen?.removeItem(CLAVE);
      return null;
    }
    return { token: v.token!, numero: v.numero!, guardado: v.guardado! };
  } catch {
    return null;
  }
}

/** Lo olvida solo si es ese pedido: otro más nuevo de la misma persona sigue guardado. */
export function olvidarPedido(token: string, almacen = almacenDelNavegador()) {
  try {
    const crudo = almacen?.getItem(CLAVE);
    if (crudo && (JSON.parse(crudo) as Partial<UltimoPedido>).token === token) {
      almacen?.removeItem(CLAVE);
    }
  } catch {
    // Valor roto o almacenamiento bloqueado: no hay nada útil que conservar.
    try {
      almacen?.removeItem(CLAVE);
    } catch {}
  }
}
