import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { modoE2E } from "../e2e/modo";
import { opcionesDePool } from "./pool";

/**
 * Crea un cliente de Prisma. `schema` permite apuntar a otro esquema de Postgres
 * (lo usan los tests de integración para no tocar los datos de `public`).
 */
export function crearClientePrisma(connectionString: string, schema?: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg(
      { connectionString, ...opcionesDePool(process.env) },
      schema ? { schema } : {},
    ),
  });
}

// En desarrollo Next recarga los módulos: se reutiliza una sola instancia para no abrir
// conexiones de más contra el pooler de Supabase.
const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Esquema de la base de la app: `public`, salvo en las pruebas de punta a punta en local
 * (DB_SCHEMA=pruebas). DB_SCHEMA solo vale en modo E2E: cargada por error en Vercel no deja la
 * tienda apuntando a un esquema vacío.
 */
export function esquemaDeLaApp(env: Record<string, string | undefined> = process.env) {
  return modoE2E(env) ? env.DB_SCHEMA || undefined : undefined;
}

/**
 * Cliente de la app. Se crea en el primer uso y no al importar el módulo, así `next build`
 * no necesita DATABASE_URL.
 */
export function obtenerPrisma(): PrismaClient {
  if (globalParaPrisma.prisma) return globalParaPrisma.prisma;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta DATABASE_URL en el entorno (ver .env.example).");
  }
  globalParaPrisma.prisma = crearClientePrisma(connectionString, esquemaDeLaApp());
  return globalParaPrisma.prisma;
}
