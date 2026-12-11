import type { Destino } from "./puertos";
import type { ZonaEnvio } from "./tipos";

/** Las 24 jurisdicciones, para el selector del checkout y la carga de zonas. */
export const PROVINCIAS = [
  "Ciudad Autónoma de Buenos Aires",
  "Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
] as const;

const ALIAS: Record<string, string> = {
  caba: "ciudad autonoma de buenos aires",
  "capital federal": "ciudad autonoma de buenos aires",
  "ciudad de buenos aires": "ciudad autonoma de buenos aires",
  "provincia de buenos aires": "buenos aires",
  "tierra del fuego, antartida e islas del atlantico sur": "tierra del fuego",
};

/** Clave para comparar provincias: sin tildes, mayúsculas ni espacios de más, con alias. */
export function claveProvincia(provincia: string): string {
  const clave = provincia
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return ALIAS[clave] ?? clave;
}

/** Código postal de 4 dígitos, a partir del código viejo (4000) o del CPA (T4000ABC). */
export function normalizarCodigoPostal(codigo: string): string | null {
  const limpio = codigo.replace(/\s+/g, "").toUpperCase();
  const coincidencia = /^(?:[A-Z])?(\d{4})(?:[A-Z]{3})?$/.exec(limpio);
  return coincidencia ? coincidencia[1] : null;
}

/**
 * Una entrada de la lista de códigos de una zona, normalizada: un código ("4000", también desde
 * el CPA "T4000ABC") o un rango ("4000-4199", inclusive). Null si no se entiende.
 */
export function normalizarEntradaCodigo(entrada: string): string | null {
  const partes = entrada.split("-").map((p) => p.trim());
  if (partes.length === 1) return normalizarCodigoPostal(partes[0]);
  if (partes.length !== 2) return null;
  const [desde, hasta] = partes.map(normalizarCodigoPostal);
  if (!desde || !hasta || desde > hasta) return null;
  return desde === hasta ? desde : `${desde}-${hasta}`;
}

/** Desde y hasta de una entrada normalizada. */
export function rangoDe(entrada: string): [string, string] {
  const [desde, hasta = desde] = entrada.split("-");
  return [desde, hasta];
}

/** Si el código (4 dígitos) está en la lista, como código suelto o dentro de un rango. */
export function codigoEnLista(codigo: string, lista: readonly string[]): boolean {
  return lista.some((entrada) => {
    const normal = normalizarEntradaCodigo(entrada);
    if (!normal) return false;
    const [desde, hasta] = rangoDe(normal);
    return codigo >= desde && codigo <= hasta;
  });
}

const porOrden = (a: ZonaEnvio, b: ZonaEnvio) =>
  a.orden - b.orden || a.nombre.localeCompare(b.nombre);

/**
 * Zona de envío para un destino, entre las zonas activas:
 * 1. Si el código postal está en la lista de alguna zona (suelto o en un rango), esa (es lo
 *    más específico).
 * 2. Si no, la zona que tiene la provincia.
 * Si hay empate, gana la de menor orden. Una zona sin provincias ni códigos no cubre nada.
 */
export function zonaPara(zonas: readonly ZonaEnvio[], destino: Destino): ZonaEnvio | null {
  const activas = zonas.filter((z) => z.activa).sort(porOrden);
  const codigo = normalizarCodigoPostal(destino.codigoPostal);
  if (codigo) {
    const porCodigo = activas.find((z) => codigoEnLista(codigo, z.codigosPostales));
    if (porCodigo) return porCodigo;
  }
  const provincia = claveProvincia(destino.provincia);
  return activas.find((z) => z.provincias.some((p) => claveProvincia(p) === provincia)) ?? null;
}
