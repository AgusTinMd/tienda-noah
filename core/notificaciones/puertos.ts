import type { Pedido } from "../pedidos/tipos";

/**
 * Avisos a los clientes (emails). La implementación real es Resend (tarea futura); mientras
 * tanto, infra/ tiene una que solo registra en el log. Si un aviso falla, tira un error: quien
 * lo llama decide si reintenta, pero nunca bloquea la creación ni el cobro de un pedido.
 */
export interface NotificadorClientes {
  /** Transferencia sin comprobante a las 24 horas: recordarle que lo suba antes de las 48. */
  recordatorioTransferencia(pedido: Pedido): Promise<void>;
}
