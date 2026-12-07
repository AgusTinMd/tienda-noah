/**
 * Crea o actualiza los buckets de Storage. Se puede correr las veces que haga falta.
 *   npm run storage:preparar
 * Usa la conexión directa a la base (DIRECT_URL); no necesita claves de Supabase.
 */
import "dotenv/config";
import { crearClientePrisma } from "../prisma/cliente";
import { BUCKETS } from "./buckets";

async function main() {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Falta DIRECT_URL en el entorno.");
  const db = crearClientePrisma(url);
  try {
    for (const bucket of Object.values(BUCKETS)) {
      await db.$executeRaw`
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES (${bucket.id}, ${bucket.id}, ${bucket.publico}, ${bucket.limiteBytes}, ${[...bucket.tipos]})
        ON CONFLICT (id) DO UPDATE SET
          public = EXCLUDED.public,
          file_size_limit = EXCLUDED.file_size_limit,
          allowed_mime_types = EXCLUDED.allowed_mime_types`;
      console.log(`Bucket ${bucket.id}: ${bucket.publico ? "público" : "privado"}`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
