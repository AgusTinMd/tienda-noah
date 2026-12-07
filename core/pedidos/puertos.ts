import type { EstadoPedido, MovimientoStock, NuevoPedido, Pedido } from "./tipos";

export type CambiosPedido = Partial<
  Omit<Pedido, "id" | "numero" | "items" | "creadoEn" | "tokenSeguimiento">
>;

export type ResultadoGuardado =
  | { ok: true; pedido: Pedido }
  /** El pedido ya no estaba en el estado esperado (otro proceso lo cambió antes). */
  | { ok: false; motivo: "conflicto" }
  /** No alcanzó el stock para reservar; lista los productos que faltaron. */
  | { ok: false; motivo: "sin_stock"; productoIds: string[] };

/**
 * Persistencia de pedidos. Cada operación es atómica (una transacción):
 * - Reservar descuenta stock solo si alcanza (`stock >= cantidad`); un stock null es ilimitado.
 * - Devolver suma stock (un stock null queda null).
 * - `actualizar` solo aplica si el pedido sigue en `estadoEsperado` (control de concurrencia
 *   entre el webhook, el cron y el panel).
 */
export interface RepositorioPedidos {
  crear(pedido: NuevoPedido, reservar: MovimientoStock[]): Promise<ResultadoGuardado>;
  actualizar(
    id: string,
    estadoEsperado: EstadoPedido,
    cambios: CambiosPedido,
    stock?: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] },
  ): Promise<ResultadoGuardado>;
  obtenerPorId(id: string): Promise<Pedido | null>;
  obtenerPorToken(token: string): Promise<Pedido | null>;
  /** Pedidos en pendiente_pago cuyo vencimiento es anterior a `ahora`. */
  listarVencidos(ahora: Date): Promise<Pedido[]>;
  /** Transferencias en pendiente_pago creadas antes de `creadosAntesDe`, sin recordatorio enviado. */
  listarParaRecordatorio(creadosAntesDe: Date): Promise<Pedido[]>;
  /** Pedidos despachados antes de `despachadosAntesDe`. */
  listarDespachadosAntesDe(despachadosAntesDe: Date): Promise<Pedido[]>;
}

/** Genera el token aleatorio del link de seguimiento. */
export interface GeneradorTokens {
  token(): string;
}
