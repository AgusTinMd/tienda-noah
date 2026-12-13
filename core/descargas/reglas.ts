import { tipoPorContenido } from "../pagos/tipo-archivo";

export const ARCHIVOS_DIGITALES = {
  /** Carpeta del bucket privado; los comprobantes van en otra (`comprobantes/`). */
  carpeta: "digitales",
  /** Cuánto dura un link de descarga: 24 horas (sección 7.5 del diseño). */
  duracionLinkMs: 24 * 60 * 60 * 1000,
  /** Cuánto dura el link firmado de Storage al que redirige la tienda: alcanza para empezar a bajar. */
  duracionFirmaMs: 5 * 60 * 1000,
  tiposPermitidos: ["image/png", "image/jpeg", "image/webp", "application/pdf", "application/zip"],
  /** Máximo por archivo del plan gratis de Supabase. */
  tamanioMaximoBytes: 50 * 1024 * 1024,
} as const;

export type ProblemaArchivoDigital = "nombre_invalido" | "tipo_invalido" | "tamanio_invalido";

export function validarArchivoDigital(archivo: {
  nombre: string;
  tipoMime: string;
  tamanioBytes: number;
}): ProblemaArchivoDigital | null {
  if (!archivo.nombre.trim()) return "nombre_invalido";
  if (!(ARCHIVOS_DIGITALES.tiposPermitidos as readonly string[]).includes(archivo.tipoMime)) {
    return "tipo_invalido";
  }
  if (archivo.tamanioBytes <= 0 || archivo.tamanioBytes > ARCHIVOS_DIGITALES.tamanioMaximoBytes) {
    return "tamanio_invalido";
  }
  return null;
}

/** Nombre apto para una ruta: minúsculas, sin acentos, solo letras, números, guiones y un punto. */
function nombreSeguro(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const punto = limpio.lastIndexOf(".");
  const base = punto > 0 ? limpio.slice(0, punto) : limpio;
  const extension = punto > 0 ? limpio.slice(punto + 1).replace(/[^a-z0-9]/g, "") : "";
  const slug = base.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "archivo";
  return extension ? `${slug}.${extension}` : slug;
}

/** Ruta en el bucket privado: digitales/<productoId>/<aleatorio>-<nombre>. */
export function rutaArchivoDigital(productoId: string, aleatorio: string, nombre: string): string {
  return `${ARCHIVOS_DIGITALES.carpeta}/${productoId}/${aleatorio}-${nombreSeguro(nombre)}`;
}

export type TipoArchivoDigital = (typeof ARCHIVOS_DIGITALES.tiposPermitidos)[number];

/** Tipo real según los primeros bytes (16 alcanzan). Null si no es un tipo permitido. */
export function tipoArchivoDigital(inicio: Uint8Array): TipoArchivoDigital | null {
  const zip = [0x50, 0x4b, 0x03, 0x04];
  if (zip.every((byte, i) => inicio[i] === byte)) return "application/zip";
  const tipo = tipoPorContenido(inicio);
  return tipo && (ARCHIVOS_DIGITALES.tiposPermitidos as readonly string[]).includes(tipo)
    ? (tipo as TipoArchivoDigital)
    : null;
}
