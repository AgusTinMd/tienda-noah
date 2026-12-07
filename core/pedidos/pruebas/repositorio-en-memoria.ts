import type { CambiosPedido, RepositorioPedidos, ResultadoGuardado } from "../puertos";
import type { EstadoPedido, MovimientoStock, NuevoPedido, Pedido } from "../tipos";

/** Doble de prueba: pedidos y stock en memoria, con las mismas garantías que el puerto. */
export class RepositorioPedidosEnMemoria implements RepositorioPedidos {
  pedidos = new Map<string, Pedido>();
  /** Stock por producto. Null = ilimitado. */
  stock = new Map<string, number | null>();
  private siguienteNumero = 1;

  constructor(stockInicial: Record<string, number | null> = {}) {
    for (const [id, unidades] of Object.entries(stockInicial)) this.stock.set(id, unidades);
  }

  private reservar(movimientos: MovimientoStock[]): string[] {
    const faltantes = movimientos
      .filter((m) => {
        const actual = this.stock.get(m.productoId);
        return actual !== null && (actual ?? 0) < m.cantidad;
      })
      .map((m) => m.productoId);
    if (faltantes.length) return faltantes;
    for (const m of movimientos) {
      const actual = this.stock.get(m.productoId);
      if (actual !== null && actual !== undefined)
        this.stock.set(m.productoId, actual - m.cantidad);
    }
    return [];
  }

  private devolver(movimientos: MovimientoStock[]) {
    for (const m of movimientos) {
      const actual = this.stock.get(m.productoId);
      if (actual !== null && actual !== undefined)
        this.stock.set(m.productoId, actual + m.cantidad);
    }
  }

  async crear(nuevo: NuevoPedido, reservar: MovimientoStock[]): Promise<ResultadoGuardado> {
    const faltantes = this.reservar(reservar);
    if (faltantes.length) return { ok: false, motivo: "sin_stock", productoIds: faltantes };
    const numero = this.siguienteNumero++;
    const pedido: Pedido = {
      ...nuevo,
      id: `ped-${numero}`,
      numero,
      comprobanteRuta: null,
      comprobanteSubidoEn: null,
      recordatorioEnviadoEn: null,
      mercadoPagoPago: null,
      numeroSeguimiento: null,
      requiereRevision: false,
      motivoCancelacion: null,
      pagadoEn: null,
      despachadoEn: null,
      entregadoEn: null,
      canceladoEn: null,
    };
    this.pedidos.set(pedido.id, pedido);
    return { ok: true, pedido };
  }

  async actualizar(
    id: string,
    estadoEsperado: EstadoPedido,
    cambios: CambiosPedido,
    stock: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] } = {},
  ): Promise<ResultadoGuardado> {
    const actual = this.pedidos.get(id);
    if (!actual || actual.estado !== estadoEsperado) return { ok: false, motivo: "conflicto" };
    if (stock.reservar?.length) {
      const faltantes = this.reservar(stock.reservar);
      if (faltantes.length) return { ok: false, motivo: "sin_stock", productoIds: faltantes };
    }
    if (stock.devolver?.length) this.devolver(stock.devolver);
    const pedido = { ...actual, ...cambios };
    this.pedidos.set(id, pedido);
    return { ok: true, pedido };
  }

  async obtenerPorId(id: string) {
    return this.pedidos.get(id) ?? null;
  }

  async obtenerPorToken(token: string) {
    return [...this.pedidos.values()].find((p) => p.tokenSeguimiento === token) ?? null;
  }

  async listarVencidos(ahora: Date) {
    return [...this.pedidos.values()].filter(
      (p) => p.estado === "pendiente_pago" && p.venceEn !== null && p.venceEn < ahora,
    );
  }

  async listarParaRecordatorio(creadosAntesDe: Date) {
    return [...this.pedidos.values()].filter(
      (p) =>
        p.medioPago === "transferencia" &&
        p.estado === "pendiente_pago" &&
        p.recordatorioEnviadoEn === null &&
        p.creadoEn < creadosAntesDe,
    );
  }

  async reclamarRecordatorio(id: string, enviadoEn: Date | null): Promise<boolean> {
    const pedido = this.pedidos.get(id);
    if (!pedido || pedido.estado !== "pendiente_pago") return false;
    if (enviadoEn !== null && pedido.recordatorioEnviadoEn !== null) return false;
    this.pedidos.set(id, { ...pedido, recordatorioEnviadoEn: enviadoEn });
    return true;
  }

  async listarDespachadosAntesDe(despachadosAntesDe: Date) {
    return [...this.pedidos.values()].filter(
      (p) =>
        p.estado === "despachado" && p.despachadoEn !== null && p.despachadoEn < despachadosAntesDe,
    );
  }
}
