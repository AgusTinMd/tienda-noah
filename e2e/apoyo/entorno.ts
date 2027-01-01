import { join } from "node:path";
import "dotenv/config";

/*
 * Entorno de las pruebas de punta a punta. Todo lo que recibe el servidor (`next start`) sale
 * de acá: valores de prueba, nunca secretos reales. Sin RESEND_API_KEY, MP_ACCESS_TOKEN ni la
 * clave de Storage: con E2E=1 el servidor usa la pasarela falsa y guarda los emails en archivos
 * (ver infra/e2e/).
 */

export const PUERTO = Number(process.env.E2E_PUERTO ?? 3100);
export const URL_BASE = `http://localhost:${PUERTO}`;

/** Carpeta donde el servidor deja los emails (uno por archivo JSON). */
export const CARPETA_EMAILS = join(process.cwd(), "e2e", ".salida", "emails");
/** Estado de sesión guardado por el proyecto "sesiones" (e2e/sesiones.setup.ts). */
export const CARPETA_SESIONES = join(process.cwd(), "e2e", ".salida", "sesiones");

/** Secreto del webhook de Mercado Pago de las pruebas: el servidor y la prueba usan este. */
export const SECRETO_WEBHOOK_MP = "secreto-webhook-e2e";
export const SECRETO_CRON = "secreto-cron-e2e-0123456789";

const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/**
 * Parámetros de la cadena de conexión que pg deja usar para ir a otro lado: `host` y `hostaddr`
 * pisan el host de la URL, y `options` puede cambiar el search_path. Con cualquiera de ellos,
 * ni "localhost" ni el esquema garantizan nada.
 */
const PARAMETROS_PROHIBIDOS = ["host", "hostaddr", "options"];

/**
 * La base de las pruebas, que las pruebas vacían antes de empezar:
 * - En GitHub Actions, DATABASE_URL del job: un Postgres descartable en localhost, en `public`.
 *   Se exigen CI y GITHUB_ACTIONS: CI sola la puede tener definida cualquier terminal.
 * - En cualquier otro caso, siempre el esquema `pruebas`, aunque la URL diga localhost: un
 *   túnel o una redirección de localhost:5432 podría llevar a la base compartida.
 * Cualquier otra combinación se rechaza.
 */
export function baseE2E(env: Record<string, string | undefined> = process.env): {
  url: string;
  esquema: string | undefined;
} {
  const enGitHub = !!env.CI && env.GITHUB_ACTIONS === "true";
  const url = env.E2E_DATABASE_URL ?? (enGitHub ? env.DATABASE_URL : env.DIRECT_URL);
  if (!url)
    throw new Error("Falta la base de las pruebas: DATABASE_URL en CI o DIRECT_URL en local.");
  const conexion = new URL(url);
  for (const clave of conexion.searchParams.keys()) {
    if (PARAMETROS_PROHIBIDOS.includes(clave.toLowerCase())) {
      throw new Error(
        `La base de las pruebas no puede llevar el parámetro "${clave}": puede llevar a otra base o a otro esquema.`,
      );
    }
  }
  const baseDelCI = enGitHub && HOSTS_LOCALES.has(conexion.hostname);
  if (baseDelCI) return { url, esquema: env.E2E_ESQUEMA || undefined };
  const esquema = env.E2E_ESQUEMA ?? "pruebas";
  if (esquema !== "pruebas") {
    throw new Error(
      "Las pruebas de punta a punta vacían la base: fuera del Postgres del CI solo corren en el esquema `pruebas`.",
    );
  }
  return { url, esquema };
}

/** Variables del servidor de las pruebas. */
export function entornoServidor(): Record<string, string> {
  const { url, esquema } = baseE2E();
  return {
    E2E: "1",
    E2E_EMAILS_DIR: CARPETA_EMAILS,
    DATABASE_URL: url,
    DIRECT_URL: url,
    DB_SCHEMA: esquema ?? "",
    PORT: String(PUERTO),
    URL_PUBLICA: URL_BASE,
    NEXTAUTH_URL: URL_BASE,
    AUTH_SECRET: "secreto-de-sesion-e2e-solo-para-pruebas",
    CRON_SECRET: SECRETO_CRON,
    MP_WEBHOOK_SECRET: SECRETO_WEBHOOK_MP,
    // Vacías a propósito: que no se use ninguna real aunque esté en el .env local.
    MP_ACCESS_TOKEN: "",
    RESEND_API_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    AUTH_GOOGLE_ID: "",
    AUTH_GOOGLE_SECRET: "",
    ADMIN_EMAILS: "",
    SUPABASE_URL: process.env.SUPABASE_URL ?? "https://e2e.supabase.invalid",
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
