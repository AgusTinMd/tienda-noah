import "server-only";
import type { EmpresaEnvio } from "@/core/envios/tipos";
import { cliente } from "@/cliente";
import { DURACION_LINK_COMPROBANTE_S } from "@/core/pagos/transferencia";
import {
  cancelarPedido,
  confirmarTransferencia,
  despacharPedido,
  marcarEntregado,
  marcarPagoRevisado,
  rechazarTransferencia,
} from "@/core/pedidos/casos-de-uso";
import {
  detallePedidoPanel,
  listarPedidosPanel,
  resumenPanel,
  type FiltroPedidos,
} from "@/core/pedidos/panel";
import type { Actor } from "@/core/pedidos/tipos";
import { descargasDelPanel } from "@/core/descargas/casos-de-uso";
import { detalleDelPedidoPanel, filaDelPedidoPanel } from "@/core/pedidos/vista-panel";
import { dependencias } from "./servidor";
import { transferencia } from "./transferencia";

/**
 * Panel de pedidos de Noah, del lado del servidor. No chequea permisos: lo hacen las acciones
 * de app/acciones/panel/ (solo admin) antes de llamar acá.
 */
export const panelPedidos = {
  resumen: () => resumenPanel(dependencias().panel),

  async listar(filtro: FiltroPedidos) {
    const deps = dependencias().panel;
    const pagina = await listarPedidosPanel(deps, filtro);
    const ahora = deps.reloj.ahora();
    return {
      ...pagina,
      pedidos: pagina.pedidos.map((p) => filaDelPedidoPanel(p, cliente.prefijoPedido, ahora)),
    };
  },

  async detalle(pedidoId: string) {
    const deps = dependencias().panel;
    const d = await detallePedidoPanel(deps, pedidoId);
    if (!d) return null;
    const rechazados = d.historial.filter((e) => e.comprobanteRuta !== null);
    const [descargas, comprobante, ...links] = await Promise.all([
      descargasDelPanel({ repositorio: dependencias().descargas }, d.pedido),
      d.pedido.comprobanteRuta ? linkSeguro(pedidoId) : null,
      ...rechazados.map((e) => linkSeguro(pedidoId, e.id)),
    ]);
    const linksRechazados = new Map<string, string>();
    rechazados.forEach((e, i) => {
      const link = links[i];
      if (link) linksRechazados.set(e.id, link.url);
    });
    return detalleDelPedidoPanel(
      d.pedido,
      d.historial,
      cliente.prefijoPedido,
      deps.reloj.ahora(),
      comprobante,
      linksRechazados,
      descargas,
    );
  },

  linkComprobante: (pedidoId: string, comprobanteId?: string) =>
    transferencia.linkComprobante(pedidoId, comprobanteId),

  confirmarTransferencia: (pedidoId: string, actor: Actor) =>
    confirmarTransferencia(dependencias().pedidos, pedidoId, actor),
  rechazarTransferencia: (pedidoId: string, motivo: string, actor: Actor) =>
    rechazarTransferencia(dependencias().pedidos, pedidoId, motivo, actor),
  cancelarPedido: (pedidoId: string, motivo: string, actor: Actor) =>
    cancelarPedido(dependencias().pedidos, pedidoId, motivo, actor),
  despacharPedido: (
    pedidoId: string,
    numeroSeguimiento: string,
    empresa: EmpresaEnvio | null,
    actor: Actor,
  ) => despacharPedido(dependencias().pedidos, pedidoId, numeroSeguimiento, actor, empresa),
  marcarEntregado: (pedidoId: string, actor: Actor) =>
    marcarEntregado(dependencias().pedidos, pedidoId, actor),
  marcarPagoRevisado: (pedidoId: string, nota: string, actor: Actor) =>
    marcarPagoRevisado(dependencias().pedidos, pedidoId, nota, actor),
};

/** Si Storage no responde (o falta su clave), el detalle se muestra igual, sin el link. */
async function linkSeguro(pedidoId: string, comprobanteId?: string) {
  try {
    const r = await transferencia.linkComprobante(pedidoId, comprobanteId);
    return r.ok ? { url: r.url, duracionSegundos: DURACION_LINK_COMPROBANTE_S } : null;
  } catch (error) {
    console.error("[panel] No se pudo firmar el link del comprobante:", error);
    return null;
  }
}
