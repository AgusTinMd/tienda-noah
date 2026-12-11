import type { ResultadoProductoPanel } from "@/app/acciones/tipos";
import { AGOTADO, ESPERAS, conTiempo, enviarAStorage } from "../_piezas/subida";
import type { EnviarArchivo } from "./tipos";

/**
 * Lo que devuelve una subida. `sinConfirmar` avisa que el archivo llegó a Storage pero no
 * sabemos si el servidor lo registró: la pantalla vuelve a leer el producto para salir de dudas.
 */
export type ResultadoSubida<R = ResultadoProductoPanel> =
  R | { ok: false; mensaje: string; sinConfirmar?: boolean };

/** Lo que devuelve el paso 1 (productos o mail club): la URL firmada o el error. */
export type SubidaPreparada =
  | {
      ok: true;
      ruta: string;
      urlSubida: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | { ok: false; mensaje: string };

const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);

/**
 * Sube un archivo en los tres pasos del contrato: pide la URL firmada, lo manda directo a
 * Storage con PUT y confirma. El archivo no pasa por nuestro servidor.
 *
 * Siempre termina: cada paso tiene su límite de espera. Confirmar es idempotente en el servidor
 * (si la ruta ya está registrada devuelve el producto), así que si falla o tarda se reintenta una
 * vez antes de rendirse.
 */
export async function subirDirecto<R extends { ok: boolean } = ResultadoProductoPanel>(
  archivo: File,
  preparar: () => Promise<SubidaPreparada>,
  confirmar: (ruta: string) => Promise<R>,
  enviar: EnviarArchivo = enviarAStorage,
  esperas: Pick<typeof ESPERAS, "preparar" | "confirmar"> = ESPERAS,
): Promise<ResultadoSubida<R>> {
  const subida = await conTiempo(preparar(), esperas.preparar).catch(() => null);
  if (subida === AGOTADO || subida === null) {
    return {
      ok: false,
      mensaje: `No pudimos preparar la subida de ${archivo.name}. Probá de nuevo.`,
    };
  }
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
  for (let intento = 0; intento < 2; intento++) {
    const r = await conTiempo(confirmar(subida.ruta), esperas.confirmar).catch(() => null);
    if (r !== AGOTADO && r !== null) return r;
  }
  return {
    ok: false,
    sinConfirmar: true,
    mensaje: `${archivo.name} se subió, pero no pudimos confirmar que quedó guardado. Si no aparece en la lista, probá de nuevo.`,
  };
}
