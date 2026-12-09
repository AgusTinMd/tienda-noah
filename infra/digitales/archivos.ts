import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  rutaArchivoDigital,
  tipoArchivoDigital,
  validarArchivoDigital,
} from "@/core/descargas/reglas";
import { BUCKETS } from "../storage/buckets";

/** Lo que hace falta de Storage (ver storage/supabase.ts). */
export interface StorageArchivos {
  subir(bucket: string, ruta: string, contenido: Uint8Array, tipoMime: string): Promise<void>;
  borrar(bucket: string, ruta: string): Promise<void>;
}

export type ResultadoArchivo = { ok: true; linea: string } | { ok: false; linea: string };

const BUCKET = BUCKETS.privado.id;

/**
 * Carga un archivo al formato digital de un producto: lo sube al bucket privado
 * (digitales/<productoId>/...) y lo registra. Con archivo, el formato digital se puede vender.
 * El tipo se toma del contenido, no de la extensión.
 */
export async function subirArchivoDigital(
  db: PrismaClient,
  storage: StorageArchivos,
  datos: { slug: string; nombre: string; contenido: Uint8Array },
): Promise<ResultadoArchivo> {
  const producto = await db.producto.findUnique({
    where: { slug: datos.slug },
    include: { formatoDigital: true },
  });
  if (!producto) return { ok: false, linea: `No existe un producto con slug "${datos.slug}".` };
  if (!producto.formatoDigital) {
    return { ok: false, linea: `"${producto.nombre}" no tiene formato digital.` };
  }
  const tipoMime = tipoArchivoDigital(datos.contenido.slice(0, 16));
  const problema = validarArchivoDigital({
    nombre: datos.nombre,
    tipoMime: tipoMime ?? "",
    tamanioBytes: datos.contenido.length,
  });
  if (problema || !tipoMime) {
    const motivo = {
      nombre_invalido: "el nombre está vacío",
      tipo_invalido: "tiene que ser PNG, JPG, WebP, PDF o ZIP",
      tamanio_invalido: "está vacío o pesa más de 50 MB",
    }[problema ?? "tipo_invalido"];
    return { ok: false, linea: `No se cargó "${datos.nombre}": ${motivo}.` };
  }

  const ruta = rutaArchivoDigital(producto.id, randomBytes(6).toString("base64url"), datos.nombre);
  await storage.subir(BUCKET, ruta, datos.contenido, tipoMime);
  try {
    const archivo = await db.archivoDigital.create({
      data: {
        formatoDigitalId: producto.formatoDigital.id,
        nombre: datos.nombre.trim(),
        ruta,
        tamanioBytes: datos.contenido.length,
      },
    });
    return {
      ok: true,
      linea: `Cargado "${archivo.nombre}" en "${producto.nombre}" (id ${archivo.id}).`,
    };
  } catch (error) {
    await storage.borrar(BUCKET, ruta).catch(() => {});
    throw error;
  }
}

/** Archivos cargados de un producto, para ver sus ids. */
export async function listarArchivosDigitales(db: PrismaClient, slug: string): Promise<string[]> {
  const archivos = await db.archivoDigital.findMany({
    where: { formatoDigital: { producto: { slug } } },
    include: { _count: { select: { descargas: true } } },
    orderBy: { nombre: "asc" },
  });
  return archivos.map(
    (a) => `${a.id}  ${a.nombre}  (${a.tamanioBytes ?? "?"} bytes, ${a._count.descargas} pedidos)`,
  );
}

/**
 * Quita un archivo que todavía no compró nadie. Si ya está en algún pedido no se borra: esos
 * clientes lo siguen pudiendo descargar.
 */
export async function quitarArchivoDigital(
  db: PrismaClient,
  storage: StorageArchivos,
  archivoId: string,
): Promise<ResultadoArchivo> {
  const archivo = await db.archivoDigital.findUnique({
    where: { id: archivoId },
    include: { _count: { select: { descargas: true } } },
  });
  if (!archivo) return { ok: false, linea: `No existe el archivo ${archivoId}.` };
  if (archivo._count.descargas > 0) {
    return {
      ok: false,
      linea: `"${archivo.nombre}" ya está en ${archivo._count.descargas} pedido(s): no se borra.`,
    };
  }
  await db.archivoDigital.delete({ where: { id: archivo.id } });
  await storage.borrar(BUCKET, archivo.ruta);
  return { ok: true, linea: `Quitado "${archivo.nombre}".` };
}
