import type { EstadoArrepentimiento, FilaArrepentimientoPanel } from "@/app/acciones/tipos";
import type { TonoInsignia } from "@/componentes/Insignia";
import { secciones } from "../navegacion";

/**
 * Provisorio: el Backend va a sumar un campo para las solicitudes que superaron el tope por email
 * (no se le mandan más emails a esa dirección). Se acepta cualquiera de los dos nombres.
 */
export type FilaConLimite = FilaArrepentimientoPanel & { limitada?: boolean; sinEmails?: boolean };

export const ESTADOS: { estado: EstadoArrepentimiento; texto: string; tono: TonoInsignia }[] = [
  { estado: "pendiente", texto: "Pendiente", tono: "acento" },
  { estado: "en_curso", texto: "En curso", tono: "banda" },
  { estado: "resuelta", texto: "Resuelta", tono: "exito" },
  { estado: "rechazada", texto: "Rechazada", tono: "apagado" },
];

export const estadoDe = (e: EstadoArrepentimiento) => ESTADOS.find((x) => x.estado === e)!;

/** El filtro de la lista: un estado o todas. Sin filtro, las pendientes (lo que hay que hacer). */
export type VistaArrepentimientos = { estado: EstadoArrepentimiento | "todas"; pagina: number };

export function leerVista(params: { estado?: string | string[]; pagina?: string | string[] }) {
  const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const pedido = uno(params.estado);
  const estado =
    pedido === "todas"
      ? "todas"
      : (ESTADOS.find((e) => e.estado === pedido)?.estado ?? "pendiente");
  const pagina = Math.max(1, Math.floor(Number(uno(params.pagina)) || 1));
  return { estado, pagina } satisfies VistaArrepentimientos;
}

export const hrefArrepentimientos = ({ estado, pagina }: Partial<VistaArrepentimientos> = {}) => {
  const q = new URLSearchParams();
  if (estado && estado !== "pendiente") q.set("estado", estado);
  if (pagina && pagina > 1) q.set("pagina", String(pagina));
  const s = q.toString();
  return s ? `${secciones.arrepentimientos.href}?${s}` : secciones.arrepentimientos.href;
};

export const hrefArrepentimiento = (id: string) =>
  `${secciones.arrepentimientos.href}/${encodeURIComponent(id)}`;

export interface Marca {
  texto: string;
  tono: TonoInsignia;
  /** Para leer al lado de la marca, en el detalle. */
  detalle: string;
}

/** Lo que Noah tiene que ver de un vistazo: si coincide, si está en plazo, si se cortaron los emails. */
export function marcasDe(fila: FilaConLimite): Marca[] {
  const marcas: Marca[] = [];
  if (!fila.coincide || !fila.pedido) {
    marcas.push({
      texto: "Sin coincidencia",
      tono: "agotado",
      detalle:
        "El número y el email no coinciden con ningún pedido. Escribile para confirmar cuál es.",
    });
  } else if (!fila.pedido.dentroDelPlazo) {
    marcas.push({
      texto: "Fuera de plazo",
      tono: "agotado",
      detalle: `Llegó ${textoDias(fila.pedido)}: pasaron los 10 días corridos que da la ley.`,
    });
  }
  if (fila.limitada || fila.sinEmails) {
    marcas.push({
      texto: "Sin emails",
      tono: "apagado",
      detalle:
        "Esta dirección superó el tope de solicitudes: no le mandamos el código por email. Escribile vos.",
    });
  }
  return marcas;
}

const dias = (n: number) => (n === 1 ? "1 día" : `${n} días`);

/** "a los 3 días de la entrega" o "a los 12 días de la compra (no figura entregado)". */
export function textoDias(p: NonNullable<FilaArrepentimientoPanel["pedido"]>): string {
  return p.diasDesdeEntrega !== null
    ? `a los ${dias(p.diasDesdeEntrega)} de la entrega`
    : `a los ${dias(p.diasDesdeCompra)} de la compra (no figura entregado)`;
}
