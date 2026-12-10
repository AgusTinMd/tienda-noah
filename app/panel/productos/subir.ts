import type { ResultadoProductoPanel, ResultadoSubidaPanel } from "@/app/acciones/tipos";
import type { EnviarArchivo } from "./tipos";

export type ResultadoSubida = ResultadoProductoPanel | { ok: false; mensaje: string };

const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);

/**
 * Sube un archivo en los tres pasos del contrato: pide la URL firmada, lo manda directo a
 * Storage con PUT y confirma. El archivo no pasa por nuestro servidor.
 */
export async function subirDirecto(
  archivo: File,
  preparar: () => Promise<ResultadoSubidaPanel>,
  confirmar: (ruta: string) => Promise<ResultadoProductoPanel>,
  enviar: EnviarArchivo = enviarAStorage,
): Promise<ResultadoSubida> {
  const subida = await preparar();
  if (!subida.ok) return subida;
  const { tiposPermitidos, tamanioMaximoBytes } = subida.limites;
  if (archivo.size > tamanioMaximoBytes) {
    return { ok: false, mensaje: `${archivo.name} pesa más de ${mb(tamanioMaximoBytes)} MB.` };
  }
  if (archivo.type && tiposPermitidos.length > 0 && !tiposPermitidos.includes(archivo.type)) {
    return { ok: false, mensaje: `${archivo.name} no es de un tipo que se pueda subir acá.` };
  }
  const enviado = await enviar(subida.urlSubida, archivo).catch(() => false);
  if (!enviado) {
    return {
      ok: false,
      mensaje: `No pudimos subir ${archivo.name}. Revisá la conexión y probá de nuevo.`,
    };
  }
  return confirmar(subida.ruta);
}

/** PUT directo a la URL firmada de Storage. */
async function enviarAStorage(url: string, archivo: File): Promise<boolean> {
  const respuesta = await fetch(url, {
    method: "PUT",
    body: archivo,
    headers: { "content-type": archivo.type || "application/octet-stream" },
  });
  return respuesta.ok;
}
