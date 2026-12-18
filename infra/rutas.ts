/**
 * Rutas públicas que el backend necesita conocer (para links en emails y para las URLs de
 * retorno de Mercado Pago). Las páginas las arma el chat Visual en `app/`.
 */
export const RUTAS = {
  /** Seguimiento del pedido, con el token del link. Mercado Pago agrega `?pago=...` al volver. */
  seguimiento: (token: string) => `/pedido/${encodeURIComponent(token)}`,
  webhookMercadoPago: "/api/webhooks/mercadopago",
  /** Link de descarga de un archivo digital: registra la descarga y redirige al archivo. */
  descarga: (descargaId: string, tokenPedido: string, venceEn: Date) =>
    `/api/descargas/${encodeURIComponent(descargaId)}?t=${encodeURIComponent(tokenPedido)}&v=${venceEn.getTime()}`,
  /** Detalle del pedido en el panel (links de los avisos a Noah). */
  panelPedido: (id: string) => `/panel/pedidos/${encodeURIComponent(id)}`,
  /** Lista de arrepentimientos en el panel (link del resumen diario a Noah). */
  panelArrepentimientos: "/panel/arrepentimientos",
  /** Elegir una contraseña nueva, con el token del email. */
  recuperarContrasenia: (token: string) => `/recuperar/${encodeURIComponent(token)}`,
  /** Confirmar el email, con el token del email. */
  verificarEmail: (token: string) => `/verificar-email/${encodeURIComponent(token)}`,
  /** Confirmar la suscripción al newsletter (página con botón), con el token del email. */
  confirmarNewsletter: (token: string) => `/newsletter/confirmar/${encodeURIComponent(token)}`,
  /** Darse de baja del newsletter (página con botón), con el token de baja. */
  bajaNewsletter: (token: string) => `/newsletter/baja/${encodeURIComponent(token)}`,
  /** Baja con un clic (POST) desde Gmail o Yahoo: va en la cabecera List-Unsubscribe. */
  bajaNewsletterUnClic: (token: string) =>
    `/api/newsletter/baja?token=${encodeURIComponent(token)}`,
} as const;

/**
 * URL pública del sitio, sin barra final: links de los emails, URLs de retorno de Mercado Pago.
 * - URL_PUBLICA manda en cualquier entorno (local, o un dominio propio).
 * - En Vercel, en un despliegue de previsualización (la rama DEV), la URL fija de la rama
 *   (VERCEL_BRANCH_URL, p. ej. tienda-noah-git-dev-….vercel.app), no la del despliegue suelto.
 * - En producción, el dominio de producción (VERCEL_PROJECT_PRODUCTION_URL).
 * Las tres VERCEL_* las expone Vercel solo; no hay que cargarlas.
 */
export function urlPublica(env: Record<string, string | undefined> = process.env): string {
  const dominio =
    env.VERCEL_ENV === "preview" && env.VERCEL_BRANCH_URL
      ? env.VERCEL_BRANCH_URL
      : env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = env.URL_PUBLICA || (dominio ? `https://${dominio}` : "");
  if (!base) throw new Error("Falta URL_PUBLICA en el entorno (ver .env.example).");
  return base.replace(/\/+$/, "");
}
