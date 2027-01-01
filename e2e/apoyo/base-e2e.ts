import { execSync } from "node:child_process";
import { Client } from "pg";
import { baseE2E } from "./entorno";

/*
 * La base de las pruebas vista desde Playwright. El seed corre con tsx en otro proceso
 * (e2e/apoyo/sembrar.ts), porque el cliente de Prisma es ESM y Playwright carga las pruebas
 * como CommonJS. Para leer o preparar datos desde una prueba, SQL con `pg`.
 */

function correrSembrar(migrar: boolean): void {
  // Comando fijo, sin datos de afuera.
  execSync(`npx tsx e2e/apoyo/sembrar.ts${migrar ? " --migrar" : ""}`, { stdio: "inherit" });
}

/** Aplica las migraciones, vacía la base y carga el seed (setup global). */
export function prepararBaseE2E(): void {
  correrSembrar(true);
}

/** Vacía la base y vuelve a cargar el seed (fixture `baseLimpia`). */
export function reiniciarBaseE2E(): void {
  correrSembrar(false);
}

/**
 * Consulta la base de las pruebas. Las tablas van sin esquema: se usa el de las pruebas.
 *   const [p] = await consultarBase<{ estado: string }>(
 *     'SELECT estado FROM pedidos WHERE "emailComprador" = $1', [email]);
 */
export async function consultarBase<T extends Record<string, unknown>>(
  sql: string,
  parametros: unknown[] = [],
): Promise<T[]> {
  const { url, esquema } = baseE2E();
  const cliente = new Client({ connectionString: url });
  await cliente.connect();
  try {
    if (esquema) await cliente.query(`SET search_path TO "${esquema}"`);
    return (await cliente.query<T>(sql, parametros)).rows;
  } finally {
    await cliente.end();
  }
}
