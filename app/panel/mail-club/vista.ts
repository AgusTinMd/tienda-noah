import { nombreMes } from "@/componentes/formato";
import { mesDeEntrega } from "@/core/catalogo/mail-club";
import { sumarMeses, type Mes } from "@/core/compartido/fechas";
import { secciones } from "../navegacion";
import type { EdicionPanel } from "./tipos";

export const hrefMailClub = secciones.mailClub.href;
export const hrefNuevaEdicion = `${hrefMailClub}/nueva`;
export const hrefEdicion = (id: string) => `${hrefMailClub}/${encodeURIComponent(id)}`;

/** "Enero 2027". */
export const mesConAnio = (mes: Mes) => {
  const nombre = nombreMes(mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${mes.slice(0, 4)}`;
};

/** "2026-12-21" → "21 de diciembre". */
export function diaYMes(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${Number(dia)} de ${nombreMes(`${anio}-${mes}`)}`;
}

/** Texto corto bajo el estado, como en las maquetas. */
export function detalleEdicion(e: Pick<EdicionPanel, "estado" | "periodo" | "vendidas">): string {
  const vendidas = e.vendidas === 1 ? "1 vendida" : `${e.vendidas} vendidas`;
  switch (e.estado) {
    case "a_la_venta":
      return `Hasta el ${diaYMes(e.periodo.hasta)} · ${vendidas}`;
    case "publicada":
      return `Sale a la venta el ${diaYMes(e.periodo.desde)}`;
    case "oculta":
      return `Sale a la venta el ${diaYMes(e.periodo.desde)} si la publicás`;
    case "cerrada":
      return vendidas;
  }
}

/** El digital está a la venta, pero sin archivo no se puede comprar. */
export const digitalSinArchivo = (e: Pick<EdicionPanel, "precioDigital" | "archivosDigitales">) =>
  e.precioDigital !== null && e.archivosDigitales === 0;

/** Los meses que se pueden elegir para una edición: desde el de entrega, un año. */
export function mesesParaElegir(ahora: Date, diaCorte: number, cantidad = 12): Mes[] {
  const primero = mesDeEntrega(ahora, diaCorte);
  return Array.from({ length: cantidad }, (_, i) => sumarMeses(primero, i));
}
