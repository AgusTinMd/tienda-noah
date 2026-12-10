import { fechaEnArgentina, formatoMes, sumarMeses, type Mes } from "../compartido/fechas";
import type { Producto } from "./tipos";

/**
 * Mes de la carta en la que entra una compra hecha en `ahora`: hasta el día de corte
 * (inclusive, en hora argentina) es la del mes en curso; después, la del mes siguiente.
 */
export function mesDeEntrega(ahora: Date, diaCorte: number): Mes {
  const hoy = fechaEnArgentina(ahora);
  const mesActual = formatoMes(hoy.anio, hoy.mes);
  return hoy.dia <= diaCorte ? mesActual : sumarMeses(mesActual, 1);
}

/**
 * La edición que se puede comprar ahora: la del mes de entrega, si está publicada (`activa`)
 * y visible. Al pasar el corte, la edición del mes se cierra sola y queda vigente la del mes
 * siguiente, si ya está publicada; si no, no hay edición a la venta ("La próxima edición abre pronto").
 */
export function edicionVigente(
  ediciones: readonly Producto[],
  ahora: Date,
  diaCorte: number,
): Producto | null {
  const mes = mesDeEntrega(ahora, diaCorte);
  return (
    ediciones.find(
      (producto) =>
        producto.tipo === "mail_club" &&
        producto.visible &&
        producto.edicionMailClub?.activa === true &&
        producto.edicionMailClub.mes === mes,
    ) ?? null
  );
}
