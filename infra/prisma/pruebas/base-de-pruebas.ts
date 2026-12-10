import "dotenv/config";
import type { PrismaClient } from "@/generated/prisma/client";
import { crearClientePrisma } from "../cliente";

/**
 * Esquema de Postgres donde corren los tests de integración. Está en la misma base de
 * desarrollo, pero separado de `public`: los tests solo crean y borran datos acá.
 * No lo expone la Data API de Supabase (solo expone `public`).
 */
export const ESQUEMA_PRUEBAS = "pruebas";

export function urlDePruebas(): string {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Falta DIRECT_URL en el entorno para los tests de integración.");
  const conEsquema = new URL(url);
  conEsquema.searchParams.set("schema", ESQUEMA_PRUEBAS);
  return conEsquema.toString();
}

export function clienteDePruebas(): PrismaClient {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Falta DIRECT_URL en el entorno para los tests de integración.");
  return crearClientePrisma(url, ESQUEMA_PRUEBAS);
}

/** Vacía todas las tablas del esquema de pruebas (nunca toca `public`). */
export async function vaciarEsquemaDePruebas(db: PrismaClient): Promise<void> {
  const tablas = await db.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename <> '_prisma_migrations'`,
    ESQUEMA_PRUEBAS,
  );
  if (tablas.length === 0) return;
  const lista = tablas.map((t) => `"${ESQUEMA_PRUEBAS}"."${t.tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
}
