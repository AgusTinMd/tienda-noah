import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Crea un cliente de Prisma. `schema` permite apuntar a otro esquema de Postgres
 * (lo usan los tests de integración para no tocar los datos de `public`).
 */
export function crearClientePrisma(connectionString: string, schema?: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }, schema ? { schema } : {}),
  });
}

function clientePorDefecto() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta DATABASE_URL en el entorno (ver .env.example).");
  }
  return crearClientePrisma(connectionString);
}

// En desarrollo Next recarga los módulos: se reutiliza una sola instancia para no abrir
// conexiones de más contra el pooler de Supabase.
const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalParaPrisma.prisma ?? clientePorDefecto();

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prisma = prisma;
}
