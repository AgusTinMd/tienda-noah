/**
 * Carga las tarifas provisorias de Correo Argentino en las zonas Tucumán, NOA y Resto del país.
 *   npm run envios:tarifas-correo
 * Solo agrega las que faltan: si una zona ya tiene tarifa de Correo Argentino (por ejemplo,
 * editada en Panel > Zonas), la deja como está. Correrlo dos veces no cambia nada.
 * Usa la conexión directa a la base (DIRECT_URL), como el seed.
 */
import "dotenv/config";
import { TARIFAS_CORREO_ARGENTINO_PROVISORIAS } from "@/core/envios/tarifas-provisorias";
import { crearClientePrisma } from "../prisma/cliente";
import { cargarTarifasProvisorias } from "./tarifas-provisorias";

async function main() {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Falta DIRECT_URL en el entorno.");
  const db = crearClientePrisma(url);
  try {
    const r = await cargarTarifasProvisorias(db, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    for (const linea of r.lineas) console.log(linea);
    console.log(`Tarifas agregadas: ${r.creadas}.`);
    if (r.sinZona > 0) process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
