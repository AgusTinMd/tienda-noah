/**
 * Da el rol admin (acceso al panel) a cuentas que ya existen. Nunca se obtiene desde la web.
 *   npm run admin:asignar                       → los emails de ADMIN_EMAILS (.env)
 *   npm run admin:asignar -- noah@example.com   → ese email
 *   ... -- --aunque-no-este-verificado          → también cuentas que no entraron con Google
 * Usa la conexión directa a la base (DIRECT_URL), como el seed.
 */
import "dotenv/config";
import { crearClientePrisma } from "../prisma/cliente";
import { asignarAdmins, emailsAdmin } from "./admins";

async function main() {
  const args = process.argv.slice(2);
  const aunqueNoEsteVerificado = args.includes("--aunque-no-este-verificado");
  const emails = args.filter((a) => !a.startsWith("--"));
  const lista = emails.length ? emails : emailsAdmin(process.env.ADMIN_EMAILS);
  if (lista.length === 0) {
    throw new Error("Pasá un email o cargá ADMIN_EMAILS en el .env (ver .env.example).");
  }
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Falta DIRECT_URL en el entorno.");
  const db = crearClientePrisma(url);
  try {
    const resultado = await asignarAdmins(db, lista, { aunqueNoEsteVerificado });
    for (const r of resultado) console.log(r.linea);
    if (resultado.some((r) => !r.ok)) process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
