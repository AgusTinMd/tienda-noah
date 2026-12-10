/**
 * Programa Supabase Cron contra el despliegue. Se puede correr las veces que haga falta.
 *   npm run cron:programar -- https://<dominio-del-despliegue>
 *   npm run cron:programar -- --quitar
 * Usa DIRECT_URL y CRON_SECRET del .env local: el secreto va a Supabase Vault y nunca
 * se imprime ni se guarda en el repo. Tiene que ser el mismo CRON_SECRET cargado en Vercel.
 */
import "dotenv/config";
import { crearClientePrisma } from "../prisma/cliente";
import { autorizado } from "./tareas";
import { comandoDelCron, SUPABASE_CRON, urlDelCron } from "./supabase-cron";

async function main() {
  const argumento = process.argv[2] ?? "";
  const quitar = argumento === "--quitar";
  const directa = process.env.DIRECT_URL;
  if (!directa) throw new Error("Falta DIRECT_URL en el .env.");

  const db = crearClientePrisma(directa);
  try {
    if (quitar) {
      await db.$executeRaw`
        SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = ${SUPABASE_CRON.trabajo}`;
      console.log(`Trabajo ${SUPABASE_CRON.trabajo} quitado (si existía).`);
      return;
    }

    const url = urlDelCron(argumento);
    const secreto = process.env.CRON_SECRET ?? "";
    // Misma regla que usa la ruta para aceptar el secreto.
    if (!autorizado(`Bearer ${secreto}`, secreto)) {
      throw new Error("CRON_SECRET falta en el .env o tiene menos de 16 caracteres.");
    }

    await db.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS pg_cron");
    await db.$executeRawUnsafe("CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions");

    const existentes = await db.$queryRaw<{ id: string }[]>`
      SELECT id::text FROM vault.secrets WHERE name = ${SUPABASE_CRON.secretoEnVault}`;
    if (existentes[0]) {
      await db.$executeRaw`SELECT vault.update_secret(${existentes[0].id}::uuid, ${secreto})`;
    } else {
      await db.$executeRaw`SELECT vault.create_secret(${secreto}, ${SUPABASE_CRON.secretoEnVault})`;
    }

    // cron.schedule con un nombre existente reemplaza el trabajo: no se duplica.
    await db.$executeRaw`
      SELECT cron.schedule(${SUPABASE_CRON.trabajo}, ${SUPABASE_CRON.horario}, ${comandoDelCron(url)})`;

    console.log(`Supabase Cron: ${SUPABASE_CRON.horario} → ${url}`);
    console.log(`Secreto guardado en Vault como "${SUPABASE_CRON.secretoEnVault}".`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
