/**
 * Supabase Cron (pg_cron + pg_net): llama a /api/cron/todas cada 15 minutos desde la base.
 * El secreto vive en Supabase Vault; el comando programado lo lee de ahí en cada corrida,
 * así no queda escrito ni en el repo ni en la tabla de trabajos de pg_cron.
 */
export const SUPABASE_CRON = {
  trabajo: "tienda-cron-todas",
  horario: "*/15 * * * *",
  secretoEnVault: "cron_secret",
  timeoutMs: 30_000,
} as const;

/** URL que llama el cron. Solo acepta https y toma el origen de lo que se le pase. */
export function urlDelCron(base: string): string {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error(`URL inválida: "${base}". Pasá la URL del despliegue, con https://.`);
  }
  if (url.protocol !== "https:") throw new Error("La URL del despliegue tiene que ser https.");
  return `${url.origin}/api/cron/todas`;
}

/** SQL que corre pg_cron en cada disparo. `url` sale de urlDelCron (sin comillas posibles). */
export function comandoDelCron(url: string): string {
  return `select net.http_get(
  url := '${url}',
  headers := jsonb_build_object(
    'Authorization',
    'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = '${SUPABASE_CRON.secretoEnVault}')
  ),
  timeout_milliseconds := ${SUPABASE_CRON.timeoutMs}
)`;
}
