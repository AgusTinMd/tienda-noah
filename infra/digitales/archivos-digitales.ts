/**
 * Archivos de los productos digitales (bucket privado, carpeta digitales/). Hasta que exista el
 * panel, Agustín los carga con este script:
 *   npm run digital:archivos -- subir <slug> <archivo> [nombre con el que se descarga]
 *   npm run digital:archivos -- listar <slug>
 *   npm run digital:archivos -- quitar <id del archivo>
 * Un formato digital sin archivo no se vende. Usa DIRECT_URL y la clave de servicio de Storage.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { crearClientePrisma } from "../prisma/cliente";
import { crearClienteStorage } from "../storage/supabase";
import { listarArchivosDigitales, quitarArchivoDigital, subirArchivoDigital } from "./archivos";

function requerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta ${nombre} en el entorno (ver .env.example).`);
  return valor;
}

async function main() {
  const [accion, ...args] = process.argv.slice(2);
  const db = crearClientePrisma(requerida("DIRECT_URL"));
  const storage = () =>
    crearClienteStorage({
      url: requerida("SUPABASE_URL"),
      claveServicio: requerida("SUPABASE_SERVICE_ROLE_KEY"),
    });
  try {
    if (accion === "subir" && args.length >= 2) {
      const [slug, ruta, nombre] = args;
      const contenido = new Uint8Array(await readFile(ruta));
      const r = await subirArchivoDigital(db, storage(), {
        slug,
        nombre: nombre ?? basename(ruta),
        contenido,
      });
      console.log(r.linea);
      if (!r.ok) process.exitCode = 1;
    } else if (accion === "listar" && args.length === 1) {
      const lineas = await listarArchivosDigitales(db, args[0]);
      console.log(lineas.length ? lineas.join("\n") : "Ese producto no tiene archivos.");
    } else if (accion === "quitar" && args.length === 1) {
      const r = await quitarArchivoDigital(db, storage(), args[0]);
      console.log(r.linea);
      if (!r.ok) process.exitCode = 1;
    } else {
      console.error(
        "Uso: npm run digital:archivos -- subir <slug> <archivo> [nombre] | listar <slug> | quitar <id>",
      );
      process.exitCode = 1;
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
