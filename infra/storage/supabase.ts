import type { AlmacenCatalogo } from "@/core/catalogo/panel-tipos";
import type { FirmadorDescargas } from "@/core/descargas/puertos";
import type { AlmacenComprobantes } from "@/core/pagos/puertos";
import { BUCKETS } from "./buckets";

/**
 * Cliente mínimo de Supabase Storage (API REST, con fetch) autenticado con la clave secreta
 * de servicio (SUPABASE_SERVICE_ROLE_KEY, del tipo sb_secret_...). Esa clave saltea RLS: se usa solo en el servidor y
 * nunca se manda al navegador. Al navegador solo le llegan URLs firmadas de un archivo.
 * API: https://supabase.github.io/storage/
 */
export interface ConfigStorage {
  /** URL del proyecto (SUPABASE_URL). */
  url: string;
  /** Clave de servicio (SUPABASE_SERVICE_ROLE_KEY). */
  claveServicio: string;
}

export type ClienteStorage = ReturnType<typeof crearClienteStorage>;

/** Ruta dentro del bucket, codificada por tramo. Sin "..", "." ni tramos vacíos. */
function camino(ruta: string): string {
  const tramos = ruta.split("/");
  if (ruta === "" || tramos.some((t) => t === "" || t === "." || t === "..")) {
    throw new Error(`Ruta de Storage inválida: ${ruta}`);
  }
  return tramos.map(encodeURIComponent).join("/");
}

const noExiste = (status: number, cuerpo: string) =>
  status === 404 || (status === 400 && /not.?found/i.test(cuerpo));

export function crearClienteStorage(config: ConfigStorage) {
  const base = `${config.url.replace(/\/+$/, "")}/storage/v1`;
  // Las claves nuevas (sb_secret_...) no son JWT: van solo en `apikey` y el gateway de Supabase
  // arma el JWT interno. Las legacy (JWT de service_role) van también como Bearer.
  const clave = config.claveServicio;
  const auth: Record<string, string> = clave.startsWith("sb_")
    ? { apikey: clave }
    : { apikey: clave, authorization: `Bearer ${clave}` };

  async function pedir(ruta: string, init: RequestInit = {}): Promise<Response> {
    return fetch(`${base}${ruta}`, { ...init, headers: { ...auth, ...init.headers } });
  }

  async function fallar(r: Response, que: string): Promise<never> {
    const detalle = (await r.text().catch(() => "")).slice(0, 300);
    throw new Error(`Storage respondió ${r.status} al ${que}: ${detalle}`);
  }

  async function postJson<T>(ruta: string, cuerpo: unknown, que: string, extra = {}): Promise<T> {
    const r = await pedir(ruta, {
      method: "POST",
      headers: { "content-type": "application/json", ...extra },
      body: JSON.stringify(cuerpo),
    });
    if (!r.ok) await fallar(r, que);
    return (await r.json()) as T;
  }

  return {
    /** Sube un archivo desde el servidor. Falla si ya existe (no pisa). */
    async subir(bucket: string, ruta: string, contenido: Uint8Array, tipoMime: string) {
      const r = await pedir(`/object/${bucket}/${camino(ruta)}`, {
        method: "POST",
        headers: { "content-type": tipoMime, "x-upsert": "false" },
        body: contenido as BodyInit,
      });
      if (!r.ok) await fallar(r, "subir");
    },

    /** URL firmada para que el navegador suba un archivo nuevo a esa ruta (dura 2 horas). */
    async urlDeSubida(bucket: string, ruta: string): Promise<string> {
      const { url } = await postJson<{ url: string }>(
        `/object/upload/sign/${bucket}/${camino(ruta)}`,
        {},
        "firmar la subida",
        { "x-upsert": "false" },
      );
      return `${base}${url}`;
    },

    /** Tamaño y primeros bytes de un archivo, sin bajarlo entero; null si no existe. */
    async leerInicio(bucket: string, ruta: string, cantidad: number) {
      const r = await pedir(`/object/authenticated/${bucket}/${camino(ruta)}`, {
        headers: { range: `bytes=0-${cantidad - 1}` },
      });
      if (!r.ok) {
        const cuerpo = await r.text().catch(() => "");
        if (noExiste(r.status, cuerpo)) return null;
        throw new Error(`Storage respondió ${r.status} al leer: ${cuerpo.slice(0, 300)}`);
      }
      const total = r.headers.get("content-range")?.match(/\/(\d+)$/)?.[1];
      const tamanioBytes = Number(total ?? r.headers.get("content-length") ?? NaN);
      const inicio = await primerosBytes(r, cantidad);
      if (!Number.isFinite(tamanioBytes)) {
        throw new Error("Storage no informó el tamaño del archivo.");
      }
      return { tamanioBytes, inicio };
    },

    async borrar(bucket: string, ruta: string) {
      camino(ruta);
      const r = await pedir(`/object/${bucket}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prefixes: [ruta] }),
      });
      if (!r.ok) await fallar(r, "borrar");
    },

    /** Link firmado de lectura que vence a los `segundos`. */
    async urlDeLectura(bucket: string, ruta: string, segundos: number): Promise<string> {
      const { signedURL } = await postJson<{ signedURL: string }>(
        `/object/sign/${bucket}/${camino(ruta)}`,
        { expiresIn: segundos },
        "firmar la lectura",
      );
      return `${base}${signedURL}`;
    },

    /** Como `urlDeLectura`, pero el navegador baja el archivo con el nombre `nombreArchivo`. */
    async urlDeDescarga(bucket: string, ruta: string, segundos: number, nombreArchivo: string) {
      const url = new URL(await this.urlDeLectura(bucket, ruta, segundos));
      url.searchParams.set("download", nombreArchivo);
      return url.toString();
    },
  };
}

/** Lee hasta `cantidad` bytes del cuerpo y corta la descarga. */
async function primerosBytes(r: Response, cantidad: number): Promise<Uint8Array> {
  if (!r.body) return new Uint8Array();
  const lector = r.body.getReader();
  const partes: Uint8Array[] = [];
  let leidos = 0;
  while (leidos < cantidad) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value);
    leidos += value.length;
  }
  await lector.cancel().catch(() => {});
  const todo = new Uint8Array(leidos);
  let desde = 0;
  for (const parte of partes) {
    todo.set(parte, desde);
    desde += parte.length;
  }
  return todo.slice(0, cantidad);
}

/** Comprobantes de transferencia: van al bucket privado. */
export function almacenComprobantes(cliente: ClienteStorage): AlmacenComprobantes {
  const bucket = BUCKETS.privado.id;
  return {
    urlDeSubida: (ruta) => cliente.urlDeSubida(bucket, ruta),
    leerInicio: (ruta, cantidad) => cliente.leerInicio(bucket, ruta, cantidad),
    borrar: (ruta) => cliente.borrar(bucket, ruta),
    urlDeLectura: (ruta, segundos) => cliente.urlDeLectura(bucket, ruta, segundos),
  };
}

/** Links de descarga de los archivos digitales (bucket privado, carpeta digitales/). */
export function firmadorDescargas(cliente: ClienteStorage): FirmadorDescargas {
  return {
    urlDeDescarga: (ruta, segundos, nombreArchivo) =>
      cliente.urlDeDescarga(BUCKETS.privado.id, ruta, segundos, nombreArchivo),
  };
}

/** Fotos (bucket público `imagenes`) y archivos digitales (bucket privado) del panel de catálogo. */
export function almacenCatalogo(cliente: ClienteStorage): AlmacenCatalogo {
  const id = (bucket: "imagenes" | "privado") => BUCKETS[bucket].id;
  return {
    urlDeSubida: (bucket, ruta) => cliente.urlDeSubida(id(bucket), ruta),
    leerInicio: (bucket, ruta, cantidad) => cliente.leerInicio(id(bucket), ruta, cantidad),
    borrar: (bucket, ruta) => cliente.borrar(id(bucket), ruta),
  };
}
