import type { OpcionEnvio } from "@/componentes/envio";
import { claveProvincia, normalizarCodigoPostal, PROVINCIAS } from "@/core/envios/zonas";
import { secciones } from "../navegacion";
import type { ZonaPanel } from "./tipos";

export const hrefZonas = secciones.zonas.href;
export const hrefNuevaZona = `${hrefZonas}/nueva`;
export const hrefZona = (id: string) => `${hrefZonas}/${encodeURIComponent(id)}`;

/** Provincias que ninguna zona activa cubre: desde ahí no se puede comprar con envío. */
export function provinciasSinZona(zonas: readonly Pick<ZonaPanel, "provincias" | "activa">[]) {
  const cubiertas = new Set(
    zonas.filter((z) => z.activa).flatMap((z) => z.provincias.map(claveProvincia)),
  );
  return PROVINCIAS.filter((p) => !cubiertas.has(claveProvincia(p)));
}

/** "Salta, Jujuy, Catamarca y 3 más". Ordenadas como en PROVINCIAS. */
export function resumenProvincias(provincias: readonly string[], maximo = 4): string {
  if (provincias.length === 0) return "Sin provincias";
  if (provincias.length === PROVINCIAS.length) return "Todo el país";
  const lista = [...provincias];
  if (lista.length <= maximo) {
    return lista.length === 1 ? lista[0] : `${lista.slice(0, -1).join(", ")} y ${lista.at(-1)}`;
  }
  return `${lista.slice(0, maximo).join(", ")} y ${lista.length - maximo} más`;
}

/** "Salta, Jujuy" etc. en una lista con y. */
export const enLista = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;

/**
 * Lee los códigos postales que escribe Noah, separados por coma, espacio o renglón. Acepta el
 * código de 4 números, el CPA (T4000ABC) o un rango (4000-4199). Devuelve los válidos sin
 * repetir y los que no se entienden, para marcarlos. El servidor los vuelve a normalizar.
 */
export function leerCodigosPostales(texto: string): { codigos: string[]; invalidos: string[] } {
  const partes = texto
    .replace(/\s*-\s*/g, "-")
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const codigos: string[] = [];
  const invalidos: string[] = [];
  for (const parte of partes) {
    const rango = /^(\d{4})-(\d{4})$/.exec(parte);
    const codigo =
      rango && rango[1] <= rango[2] ? `${rango[1]}-${rango[2]}` : normalizarCodigoPostal(parte);
    if (!codigo) invalidos.push(parte);
    else if (!codigos.includes(codigo)) codigos.push(codigo);
  }
  return { codigos, invalidos };
}

/**
 * Las empresas que ofrece una zona. Provisorio hasta el contrato del Backend: la zona trae un
 * solo precio, el de Andreani.
 */
export function empresasDeZona(zona: ZonaPanel): OpcionEnvio[] {
  return [{ empresa: "andreani", costo: zona.precio, plazoEstimado: zona.plazoEstimado }];
}
