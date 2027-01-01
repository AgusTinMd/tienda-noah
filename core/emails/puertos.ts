import type { ClaveEmail, EmailEnCola, EmailSaliente, ResultadoEnvio } from "./tipos";

/** Proveedor de emails (Resend). No tira errores: devuelve si salió o por qué no. */
export interface EnviadorEmails {
  enviar(email: EmailSaliente): Promise<ResultadoEnvio>;
}

/**
 * Cola de emails de pedidos. Hay como mucho un registro por pedido, tipo y ronda: esa es la
 * marca que evita duplicados aunque el webhook llegue dos veces.
 */
export interface ColaEmails {
  /** Agrega el email como pendiente; si ya existe (en cualquier estado), no hace nada. */
  encolar(clave: ClaveEmail, ahora: Date): Promise<void>;
  /**
   * Toma un email pendiente para mandarlo: solo uno puede tenerlo a la vez. Si ya se tomó, hay que
   * esperar: `limites[intentos]` es hasta cuándo tiene que haber sido la última vez (pasado el
   * final de la lista vale el último). Así se liberan los reclamos abandonados y se espacian los
   * reintentos. Devuelve null si no está pendiente, lo tiene otro o todavía no le toca.
   */
  reclamar(clave: ClaveEmail, ahora: Date, limites: readonly Date[]): Promise<EmailEnCola | null>;
  marcarEnviado(id: string, ahora: Date): Promise<void>;
  /**
   * Suma un intento. Conserva cuándo se tomó, que es desde donde corre la espera del siguiente.
   * Con `definitivo` deja de reintentarse: queda como perdido y se ve en el panel.
   */
  marcarFallido(id: string, error: string, definitivo: boolean): Promise<void>;
  /** Ya no corresponde mandarlo (el pedido cambió de estado o se borró). */
  descartar(id: string, motivo: string): Promise<void>;
  /** Pendientes a los que ya les toca un intento (ver `reclamar`), los más viejos primero. */
  pendientes(limites: readonly Date[], cantidad: number): Promise<ClaveEmail[]>;
}
