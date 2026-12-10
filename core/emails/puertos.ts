import type { EmailEnCola, EmailSaliente, ResultadoEnvio, TipoEmailPedido } from "./tipos";

/** Proveedor de emails (Resend). No tira errores: devuelve si salió o por qué no. */
export interface EnviadorEmails {
  enviar(email: EmailSaliente): Promise<ResultadoEnvio>;
}

/**
 * Cola de emails de pedidos. Hay como mucho un registro por pedido y tipo: esa es la marca que
 * evita duplicados aunque el webhook llegue dos veces.
 */
export interface ColaEmails {
  /** Agrega el email como pendiente; si ya existe (en cualquier estado), no hace nada. */
  encolar(pedidoId: string, tipo: TipoEmailPedido, ahora: Date): Promise<void>;
  /**
   * Toma un email pendiente para mandarlo: solo uno puede tenerlo a la vez. Un reclamo anterior a
   * `liberarReclamosAntesDe` se da por abandonado (el proceso se cortó) y se puede volver a tomar.
   * Devuelve null si no está pendiente o lo tiene otro.
   */
  reclamar(
    pedidoId: string,
    tipo: TipoEmailPedido,
    ahora: Date,
    liberarReclamosAntesDe: Date,
  ): Promise<EmailEnCola | null>;
  marcarEnviado(id: string, ahora: Date): Promise<void>;
  /** Suma un intento y libera el reclamo; con `definitivo` deja de reintentarse. */
  marcarFallido(id: string, error: string, definitivo: boolean): Promise<void>;
  /** Ya no corresponde mandarlo (el pedido cambió de estado o se borró). */
  descartar(id: string, motivo: string): Promise<void>;
  /** Pendientes para reintentar, los más viejos primero. */
  pendientes(
    liberarReclamosAntesDe: Date,
    limite: number,
  ): Promise<{ pedidoId: string; tipo: TipoEmailPedido }[]>;
}
