import { execSync } from "node:child_process";
import { urlDePruebas } from "./base-de-pruebas";

/** Antes de los tests de integración: aplica las migraciones al esquema de pruebas. */
export default function prepararEsquema() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DIRECT_URL: urlDePruebas() },
  });
}
