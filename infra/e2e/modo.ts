/**
 * Modo de pruebas de punta a punta (Playwright). Con E2E=1, el servidor no llama a servicios
 * externos: Mercado Pago es una pasarela falsa y los emails se guardan en archivos. Nunca se
 * activa en Vercel (ni en producción ni en los previews), aunque alguien cargue E2E=1.
 */
export function modoE2E(env: Record<string, string | undefined> = process.env): boolean {
  return env.E2E === "1" && !env.VERCEL && !env.VERCEL_ENV;
}
