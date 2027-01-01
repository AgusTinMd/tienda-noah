/**
 * Modo de pruebas de punta a punta (Playwright). Con E2E=1, el servidor no llama a servicios
 * externos: Mercado Pago es una pasarela falsa y los emails se guardan en archivos. Nunca se
 * activa en Vercel (ni en producción ni en los previews), aunque alguien cargue E2E=1.
 */
export function modoE2E(env: Record<string, string | undefined> = process.env): boolean {
  if (env.E2E !== "1") return false;
  if (env.VERCEL || env.VERCEL_ENV) {
    avisarIgnorado();
    return false;
  }
  return true;
}

let avisado = false;

/** Un solo aviso por proceso: E2E=1 cargado en Vercel es un error de configuración. */
function avisarIgnorado() {
  if (avisado) return;
  avisado = true;
  console.warn("[e2e] E2E=1 se ignora en Vercel: la tienda usa los servicios reales.");
}
