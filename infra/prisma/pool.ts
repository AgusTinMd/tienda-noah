/**
 * Conexiones por instancia. En Vercel cada función abre su propio pool contra el pooler
 * de Supabase en modo transacción (6543), que es el que reparte las conexiones reales:
 * alcanza con pocas por instancia. Se puede subir con DB_POOL_MAX.
 */
const MAX_POR_DEFECTO = 3;

export function opcionesDePool(env: Record<string, string | undefined>): { max: number } {
  const valor = env.DB_POOL_MAX ?? "";
  const max = /^\d+$/.test(valor) ? Number(valor) : 0;
  return { max: max > 0 ? max : MAX_POR_DEFECTO };
}
