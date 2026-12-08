/**
 * Rutas públicas que el backend necesita conocer (para links en emails y para las URLs de
 * retorno de Mercado Pago). Las páginas las arma el chat Visual en `app/`.
 */
export const RUTAS = {
  /** Seguimiento del pedido, con el token del link. Mercado Pago agrega `?pago=...` al volver. */
  seguimiento: (token: string) => `/pedido/${encodeURIComponent(token)}`,
  webhookMercadoPago: "/api/webhooks/mercadopago",
} as const;

/**
 * URL pública del sitio, sin barra final. URL_PUBLICA manda; si no está, en Vercel se usa
 * el dominio de producción que Vercel expone solo (VERCEL_PROJECT_PRODUCTION_URL).
 */
export function urlPublica(env: Record<string, string | undefined> = process.env): string {
  const base =
    env.URL_PUBLICA ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (!base) throw new Error("Falta URL_PUBLICA en el entorno (ver .env.example).");
  return base.replace(/\/+$/, "");
}
