import "server-only";
import { cliente } from "@/cliente";
import { DURACION_LINK_COMPROBANTE_S } from "@/core/pagos/transferencia";
import {
  cancelarPedido,
  confirmarTransferencia,
  marcarEntregado,
  rechazarTransferencia,
} from "@/core/pedidos/casos-de-uso";
import {
  detallePedidoPanel,
  listarPedidosPanel,
  resumenPanel,
  type FiltroPedidos,
} from "@/core/pedidos/panel";
import type { Actor } from "@/core/pedidos/tipos";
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
    const comprobante = d.pedido.comprobanteRuta ? await linkSeguro(pedidoId) : null;
    return detalleDelPedidoPanel(
      d.pedido,
      d.historial,
      cliente.prefijoPedido,
      deps.reloj.ahora(),
      comprobante,
    );
  },

  linkComprobante: (pedidoId: string) => transferencia.linkComprobante(pedidoId),

  confirmarTransferencia: (pedidoId: string, actor: Actor) =>
    confirmarTransferencia(dependencias().pedidos, pedidoId, actor),
  rechazarTransferencia: (pedidoId: string, motivo: string, actor: Actor) =>
    rechazarTransferencia(dependencias().pedidos, pedidoId, motivo, actor),
  cancelarPedido: (pedidoId: string, motivo: string, actor: Actor) =>
    cancelarPedido(dependencias().pedidos, pedidoId, motivo, actor),
  marcarEntregado: (pedidoId: string, actor: Actor) =>
    marcarEntregado(dependencias().pedidos, pedidoId, actor),
};

/** Si Storage no responde (o falta su clave), el detalle se muestra igual, sin el link. */
async function linkSeguro(pedidoId: string) {
  try {
    const r = await transferencia.linkComprobante(pedidoId);
    return r.ok ? { url: r.url, duracionSegundos: DURACION_LINK_COMPROBANTE_S } : null;
  } catch (error) {
    console.error("[panel] No se pudo firmar el link del comprobante:", error);
    return null;
  }
}
