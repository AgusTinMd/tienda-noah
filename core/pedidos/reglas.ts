/** Plazos de los pedidos. Los marcados como criterio propio están en la sección 7 del diseño. */
export const PLAZOS = {
  /** Mercado Pago: si no se aprueba en este tiempo, se cancela y se devuelve el stock. */
  reservaMercadoPagoMs: 30 * 60 * 1000,
  /** Transferencia: tiempo para subir el comprobante. */
  reservaTransferenciaMs: 48 * 60 * 60 * 1000,
  /**
   * Transferencia sin comprobante: recordatorio al cliente a partir de este tiempo.
   * Supabase Cron corre cada 15 minutos, así que el aviso sale a las 24 h (más 15 minutos como
   * mucho), con otras 24 h por delante antes de la cancelación de las 48 h.
   */
  recordatorioTransferenciaMs: 24 * 60 * 60 * 1000,
  /** Despachado: se marca entregado solo después de este tiempo. */
  entregaAutomaticaMs: 15 * 24 * 60 * 60 * 1000,
} as const;

export const COMPROBANTE = {
  tamanioMaximoBytes: 5 * 1024 * 1024,
  tiposPermitidos: ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"],
} as const;
