import { nombreMes } from "@/componentes/formato";
import { mesDeEntrega } from "@/core/catalogo/mail-club";
import { sumarMeses, type Mes } from "@/core/compartido/fechas";
import { secciones } from "../navegacion";
import type { EdicionPanel } from "./tipos";

export const hrefMailClub = secciones.mailClub.href;
export const hrefNuevaEdicion = `${hrefMailClub}/nueva`;
export const hrefEdicion = (id: string) => `${hrefMailClub}/${encodeURIComponent(id)}`;

/**
 * - a_la_venta: publicada y es la del mes de entrega (se compra ahora).
 * - proxima: publicada, de un mes que todavía no abrió.
 * - oculta: sin publicar y todavía a tiempo.
 * - cerrada: de un mes que ya pasó el corte.
 */
export type EstadoEdicion = "a_la_venta" | "proxima" | "oculta" | "cerrada";

export function estadoEdicion(
  edicion: Pick<EdicionPanel, "mes" | "publicada">,
  ahora: Date,
  diaCorte: number,
): EstadoEdicion {
  const entrega = mesDeEntrega(ahora, diaCorte);
  if (edicion.mes < entrega) return "cerrada";
  if (!edicion.publicada) return "oculta";
  return edicion.mes === entrega ? "a_la_venta" : "proxima";
}

/** "Enero 2027". */
export const mesConAnio = (mes: Mes) => {
  const nombre = nombreMes(mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${mes.slice(0, 4)}`;
};

const diaDe = (dia: number, mes: Mes) => `${dia} de ${nombreMes(mes)}`;

/** Desde cuándo y hasta cuándo se vende la edición de un mes. */
export function ventanaDeVenta(mes: Mes, diaCorte: number) {
  return { desde: diaDe(diaCorte + 1, sumarMeses(mes, -1)), hasta: diaDe(diaCorte, mes) };
}

/** Texto corto bajo el estado, como en las maquetas. */
export function detalleEdicion(e: EdicionPanel, estado: EstadoEdicion, diaCorte: number): string {
  const { desde, hasta } = ventanaDeVenta(e.mes, diaCorte);
  const vendidas = e.vendidas === 1 ? "1 vendida" : `${e.vendidas} vendidas`;
  switch (estado) {
    case "a_la_venta":
      return `Hasta el ${hasta} · ${vendidas}`;
    case "proxima":
      return `Sale a la venta el ${desde}`;
    case "oculta":
      return `Sale a la venta el ${desde} si la publicás`;
    case "cerrada":
      return vendidas;
  }
}

/** Los meses que se pueden elegir para una edición: desde el de entrega, un año. */
export function mesesParaElegir(ahora: Date, diaCorte: number, cantidad = 12): Mes[] {
  const primero = mesDeEntrega(ahora, diaCorte);
  return Array.from({ length: cantidad }, (_, i) => sumarMeses(primero, i));
}

/** Nuevas primero; las cerradas al final. */
export function ordenarEdiciones<T extends Pick<EdicionPanel, "mes">>(ediciones: readonly T[]) {
  return [...ediciones].sort((a, b) => b.mes.localeCompare(a.mes));
}
