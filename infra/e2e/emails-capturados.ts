import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { EnviadorEmails } from "@/core/emails/puertos";

/**
 * Enviador de las pruebas de punta a punta (solo con modoE2E): no manda nada, escribe cada
 * email como un JSON en `carpeta` para que la prueba lo lea (ver e2e/apoyo/emails.ts).
 */
export function enviadorACarpeta(carpeta: string): EnviadorEmails {
  let n = 0;
  return {
    async enviar(email) {
      mkdirSync(carpeta, { recursive: true });
      const nombre = `${Date.now()}-${process.pid}-${++n}.json`;
      writeFileSync(
        join(carpeta, nombre),
        JSON.stringify({ ...email, enviadoEn: new Date().toISOString() }, null, 2),
        "utf8",
      );
      return { ok: true };
    },
  };
}
