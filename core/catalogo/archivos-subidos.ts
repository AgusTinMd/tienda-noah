import { ARCHIVOS_DIGITALES, tipoArchivoDigital, validarArchivoDigital } from "../descargas/reglas";
import { BYTES_PARA_DETECTAR } from "../pagos/tipo-archivo";
import type { AlmacenCatalogo } from "./panel-tipos";

/*
 * Archivos del formato digital subidos directo al bucket privado (productos y ediciones del mail
 * club): la URL firmada la arma cada panel; acá se valida lo que llegó antes de guardarlo.
 */

export const LIMITES_ARCHIVOS = {
  tiposPermitidos: ARCHIVOS_DIGITALES.tiposPermitidos,
  tamanioMaximoBytes: ARCHIVOS_DIGITALES.tamanioMaximoBytes,
} as const;

export const carpetaArchivos = (productoId: string) =>
  `${ARCHIVOS_DIGITALES.carpeta}/${productoId}/`;

/** La ruta salió de rutaArchivoDigital para ese producto (no apunta a otra carpeta). */
export function rutaDelProducto(productoId: string, ruta: string): boolean {
  const carpeta = carpetaArchivos(productoId);
  return (
    ruta.startsWith(carpeta) && /^[A-Za-z0-9_-]+(\.[a-z0-9]+)?$/.test(ruta.slice(carpeta.length))
  );
}

export type ProblemaArchivoSubido =
  "sin_archivo" | "tipo_invalido" | "muy_grande" | "nombre_invalido";

/**
 * Revisa el archivo subido: tipo por el contenido (no por la extensión), tamaño y nombre. Si no
 * sirve, lo borra del bucket.
 */
export async function revisarArchivoSubido(
  almacen: AlmacenCatalogo,
  ruta: string,
  nombre: string,
): Promise<{ ok: true; tamanioBytes: number } | { ok: false; error: ProblemaArchivoSubido }> {
  const archivo = await almacen.leerInicio("privado", ruta, BYTES_PARA_DETECTAR);
  if (!archivo) return { ok: false, error: "sin_archivo" };
  const problema = validarArchivoDigital({
    nombre,
    tipoMime: tipoArchivoDigital(archivo.inicio) ?? "",
    tamanioBytes: archivo.tamanioBytes,
  });
  if (!problema) return { ok: true, tamanioBytes: archivo.tamanioBytes };
  await almacen.borrar("privado", ruta).catch(() => {});
  return {
    ok: false,
    error:
      problema === "nombre_invalido"
        ? "nombre_invalido"
        : problema === "tipo_invalido" || archivo.tamanioBytes === 0
          ? "tipo_invalido"
          : "muy_grande",
  };
}
