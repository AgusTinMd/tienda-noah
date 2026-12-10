/**
 * Tipo real de un comprobante según sus primeros bytes ("números mágicos"), sin confiar en la
 * extensión ni en el tipo que declara el navegador. Solo reconoce los tipos de COMPROBANTE.
 */
export type TipoComprobante =
  "image/jpeg" | "image/png" | "image/webp" | "image/heic" | "application/pdf";

/** Cuántos bytes del principio del archivo hacen falta para reconocerlo. */
export const BYTES_PARA_DETECTAR = 16;

/** Marcas de HEIC/HEIF en la caja "ftyp" (las fotos del iPhone). */
const MARCAS_HEIC = ["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"];

const empiezaCon = (b: Uint8Array, firma: readonly number[], desde = 0) =>
  b.length >= desde + firma.length && firma.every((byte, i) => b[desde + i] === byte);

const texto = (b: Uint8Array, desde: number, largo: number) =>
  String.fromCharCode(...b.slice(desde, desde + largo));

export function tipoPorContenido(inicio: Uint8Array): TipoComprobante | null {
  if (empiezaCon(inicio, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (empiezaCon(inicio, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (texto(inicio, 0, 4) === "RIFF" && texto(inicio, 8, 4) === "WEBP") return "image/webp";
  if (texto(inicio, 4, 4) === "ftyp" && MARCAS_HEIC.includes(texto(inicio, 8, 4))) {
    return "image/heic";
  }
  if (texto(inicio, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}
