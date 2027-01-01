import { mkdirSync, rmSync } from "node:fs";
import { prepararBaseE2E } from "./apoyo/base-e2e";
import { CARPETA_EMAILS, CARPETA_SESIONES } from "./apoyo/entorno";

/** Antes de la tanda: migraciones, base limpia con el seed, y sin emails ni sesiones viejas. */
export default function setupGlobal() {
  prepararBaseE2E();
  for (const carpeta of [CARPETA_EMAILS, CARPETA_SESIONES]) {
    rmSync(carpeta, { recursive: true, force: true });
    mkdirSync(carpeta, { recursive: true });
  }
}
