import type { TipoAviso } from "../emails/tipos";
import type {
  Actor,
  EstadoPedido,
  EventoPedido,
  MovimientoStock,
  NuevoPedido,
  Pedido,
} from "./tipos";

export type CambiosPedido = Partial<
  Omit<Pedido, "id" | "numero" | "items" | "creadoEn" | "tokenSeguimiento">
>;

export type ResultadoGuardado =
  | { ok: true; pedido: Pedido }
  /** El pedido ya no estaba en el estado esperado (otro proceso lo cambió antes). */
  | { ok: false; motivo: "conflicto" }
  /** No alcanzó el stock para reservar; lista los productos que faltaron. */
  | { ok: false; motivo: "sin_stock"; productoIds: string[] };

/** Quién y cuándo, para el evento del historial que acompaña un cambio de estado. */
export interface Registro {
  actor: Actor;
  en: Date;
  detalle?: string | null;
  comprobanteRuta?: string | null;
}

/**
 * Persistencia de pedidos. Cada operación es atómica (una transacción):
 * - Reservar descuenta stock solo si alcanza (`stock >= cantidad`); un stock null es ilimitado.
 * - Devolver suma stock (un stock null queda null).
 * - `actualizar` solo aplica si el pedido sigue en `estadoEsperado` (control de concurrencia
 *   entre el webhook, el cron y el panel).
 * - Si se pasa `registro`, en la misma transacción se guarda el evento del historial: la creación
 *   (de null a su estado) o el cambio (de `estadoEsperado` a `cambios.estado`). Un cambio sin
 *   estado nuevo (por ejemplo, Noah marca un pago revisado) queda con `de` igual a `a`.
 */
export interface RepositorioPedidos {
  crear(
    pedido: NuevoPedido,
    reservar: MovimientoStock[],
    registro?: Registro,
  ): Promise<ResultadoGuardado>;
  actualizar(
    id: string,
    estadoEsperado: EstadoPedido,
    cambios: CambiosPedido,
    stock?: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] },
    registro?: Registro,
  ): Promise<ResultadoGuardado>;
  /** Historial de estados del pedido, del más viejo al más nuevo. */
  historial(pedidoId: string): Promise<EventoPedido[]>;
  obtenerPorId(id: string): Promise<Pedido | null>;
  obtenerPorToken(token: string): Promise<Pedido | null>;
  /** Pedidos en pendiente_pago cuyo vencimiento es anterior a `ahora`. */
  listarVencidos(ahora: Date): Promise<Pedido[]>;
  /** Transferencias en pendiente_pago creadas antes de `creadosAntesDe`, sin recordatorio enviado. */
  listarParaRecordatorio(creadosAntesDe: Date): Promise<Pedido[]>;
  /**
   * Marca el recordatorio como enviado solo si el pedido sigue en pendiente_pago y todavía no
   * tenía recordatorio. Devuelve true si lo marcó este llamado (así dos corridas no lo mandan dos
   * veces). Con `null` lo desmarca, para reintentar si el envío falló.
   */
  reclamarRecordatorio(id: string, enviadoEn: Date | null): Promise<boolean>;
  /**
   * Guarda el link de pago de Mercado Pago solo si el pedido sigue en pendiente_pago y todavía
   * no tenía uno. Devuelve el link que quedó guardado (el de este llamado o el de otro que llegó
   * antes), o null si el pedido ya no está pendiente de pago.
   */
  guardarLinkPago(id: string, url: string): Promise<string | null>;
  /** Pedidos despachados antes de `despachadosAntesDe`. */
  listarDespachadosAntesDe(despachadosAntesDe: Date): Promise<Pedido[]>;
}

/** Genera el token aleatorio del link de seguimiento. */
export interface GeneradorTokens {
  token(): string;
}

/**
 * Un canal para avisarle a Noah (la dueña) de algo que pasó con un pedido. Hoy hay uno, el email
 * (core/emails: `avisarNoahPorEmail`); WhatsApp y push se suman implementando lo mismo.
 */
export interface CanalAvisos {
  avisar(pedido: Pedido, tipo: TipoAviso): Promise<void>;
}

/** Junta varios canales en uno: avisa por todos, y si uno falla siguen los demás. */
export function variosCanales(...canales: CanalAvisos[]): CanalAvisos {
  return {
    async avisar(pedido, tipo) {
      await Promise.all(canales.map((c) => c.avisar(pedido, tipo).catch(() => {})));
    },
  };
}
