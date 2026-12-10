import type { ResumenPanel } from "../_piezas/ResumenInicio";

/**
 * Datos de prueba del inicio del panel, hasta que estén las consultas del Backend.
 * Son ejemplos: no salen de la base.
 */
export const resumenDePrueba: ResumenPanel = {
  comprobantesPorRevisar: 2,
  pagosParaRevisar: [
    { numero: "NS-0035", motivo: "se pagó por otro monto.", href: "/panel/pedidos/NS-0035" },
  ],
  paraDespachar: 3,
  despachoMasViejo: "el lunes",
  umbralStockBajo: 3,
  stockBajo: [
    { nombre: "Print café", quedan: 2, href: "/panel/productos/print-cafe" },
    { nombre: "Gato naranja", quedan: 1, href: "/panel/productos/gato-naranja" },
    { nombre: "Gato gris", quedan: 0, href: "/panel/productos/gato-gris" },
  ],
  porVencer: [{ numero: "NS-0039", vence: "hoy a las 18:40", href: "/panel/pedidos/NS-0039" }],
};

export const resumenVacio: ResumenPanel = {
  comprobantesPorRevisar: 0,
  pagosParaRevisar: [],
  paraDespachar: 0,
  despachoMasViejo: null,
  umbralStockBajo: 3,
  stockBajo: [],
  porVencer: [],
};

/** El número rojo junto a "Pedidos". */
export const pendientesDe = (r: ResumenPanel) =>
  r.comprobantesPorRevisar + r.pagosParaRevisar.length;
