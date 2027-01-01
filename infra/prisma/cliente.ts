import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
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
 * Cliente de la app. Se crea en el primer uso y no al importar el módulo, así `next build`
 * no necesita DATABASE_URL.
 */
export function obtenerPrisma(): PrismaClient {
  if (globalParaPrisma.prisma) return globalParaPrisma.prisma;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta DATABASE_URL en el entorno (ver .env.example).");
  }
  // DB_SCHEMA: solo para las pruebas de punta a punta en local (esquema `pruebas`). En
  // producción no se define y se usa `public`.
  globalParaPrisma.prisma = crearClientePrisma(
    connectionString,
    process.env.DB_SCHEMA || undefined,
  );
  return globalParaPrisma.prisma;
}
