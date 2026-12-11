/**
 * Piezas comunes de las subidas directas a Storage (fotos, archivos digitales y banners).
 * Cada paso tiene un límite de espera: ninguna subida puede quedar en "Subiendo…" para siempre.
 */

/** Cuánto se espera cada paso, en milisegundos. */
export const ESPERAS = {
  /** Pedir la URL firmada al servidor. */
  preparar: 30_000,
  /** Que el servidor registre el archivo (lee el comienzo para detectar el tipo). */
  confirmar: 60_000,
  /** El PUT a Storage puede tardar mucho con archivos grandes: se corta si deja de avanzar. */
  sinAvance: 45_000,
};

export const AGOTADO = Symbol("agotado");

/** La promesa, o AGOTADO si no termina a tiempo. Un rechazo sigue siendo un rechazo. */
export function conTiempo<T>(promesa: Promise<T>, ms: number): Promise<T | typeof AGOTADO> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<typeof AGOTADO>((resolver) => {
    reloj = setTimeout(() => resolver(AGOTADO), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(reloj));
}

/**
 * PUT directo a la URL firmada de Storage. Usa XMLHttpRequest para ver el avance: si pasan
 * `sinAvanceMs` sin novedades (ni bytes enviados ni respuesta), corta y devuelve false.
 * Siempre termina: con true si Storage respondió 2xx, con false en cualquier otro caso.
 */
export function enviarAStorage(
  url: string,
  archivo: File,
  sinAvanceMs: number = ESPERAS.sinAvance,
): Promise<boolean> {
  return new Promise((resolver) => {
    const xhr = new XMLHttpRequest();
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let terminado = false;
    const terminar = (ok: boolean) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(reloj);
      resolver(ok);
    };
    const vigilar = () => {
      clearTimeout(reloj);
      reloj = setTimeout(() => {
        xhr.abort();
        terminar(false);
      }, sinAvanceMs);
    };
    try {
      xhr.open("PUT", url);
      xhr.setRequestHeader("content-type", archivo.type || "application/octet-stream");
      xhr.upload.onprogress = vigilar;
      xhr.upload.onload = vigilar;
      xhr.onprogress = vigilar;
      xhr.onload = () => terminar(xhr.status >= 200 && xhr.status < 300);
      xhr.onerror = () => terminar(false);
      xhr.onabort = () => terminar(false);
      xhr.ontimeout = () => terminar(false);
      vigilar();
      xhr.send(archivo);
    } catch {
      terminar(false);
    }
  });
}
