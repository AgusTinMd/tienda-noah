import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { CARPETA_EMAILS } from "./entorno";

/** Un email tal como lo dejó el servidor de las pruebas (infra/e2e/emails-capturados.ts). */
export interface EmailCapturado {
  para: string;
  asunto: string;
  html: string;
  texto: string;
  claveIdempotencia?: string;
  enviadoEn: string;
}

/** Todos los emails capturados, del más viejo al más nuevo. */
export function leerEmails(): EmailCapturado[] {
  if (!existsSync(CARPETA_EMAILS)) return [];
  return readdirSync(CARPETA_EMAILS)
    .filter((a) => a.endsWith(".json"))
    .map((a) => JSON.parse(readFileSync(join(CARPETA_EMAILS, a), "utf8")) as EmailCapturado)
    .sort((a, b) => a.enviadoEn.localeCompare(b.enviadoEn));
}

/** Borra los emails capturados (por ejemplo, al empezar una prueba). */
export function borrarEmails(): void {
  rmSync(CARPETA_EMAILS, { recursive: true, force: true });
}

/**
 * Espera a que llegue un email que cumpla el filtro y lo devuelve. Muchos emails salen en
 * segundo plano (después de responder), así que se reintenta unos segundos.
 */
export async function esperarEmail(
  filtro: { para?: string; asunto?: string | RegExp },
  timeout = 10_000,
): Promise<EmailCapturado> {
  const cumple = (e: EmailCapturado) =>
    (!filtro.para || e.para.toLowerCase() === filtro.para.toLowerCase()) &&
    (!filtro.asunto ||
      (typeof filtro.asunto === "string"
        ? e.asunto.includes(filtro.asunto)
        : filtro.asunto.test(e.asunto)));
  let encontrado: EmailCapturado | undefined;
  await expect
    .poll(() => (encontrado = leerEmails().find(cumple)), {
      timeout,
      message: `No llegó un email para ${filtro.para ?? "cualquiera"} (${filtro.asunto ?? "cualquier asunto"})`,
    })
    .toBeTruthy();
  return encontrado!;
}
