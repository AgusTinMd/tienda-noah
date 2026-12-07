import type { NotificadorClientes } from "@/core/notificaciones/puertos";
import { numeroLegible } from "@/core/pedidos/numero";
import { cliente } from "@/cliente";

/**
 * Notificador provisorio: solo deja constancia en el log hasta que se integre Resend.
 * No registra datos personales (ni email ni nombre): solo el número y el id del pedido.
 */
export const notificadorLog: NotificadorClientes = {
  async recordatorioTransferencia(pedido) {
    console.info(
      `[aviso] Recordatorio de transferencia para el pedido ${numeroLegible(
        cliente.prefijoPedido,
        pedido.numero,
      )} (${pedido.id}). Pendiente de enviar por email cuando se integre Resend.`,
    );
  },
};
