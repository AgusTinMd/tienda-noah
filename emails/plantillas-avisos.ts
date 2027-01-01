import type { DatosAviso, PlantillasAvisos, TipoAviso } from "@/core/emails/tipos";
import { formatearPrecio } from "@/componentes/formato";
import { boton, COLORES, esc, FUENTE_TEXTO, FUENTE_TITULOS, parrafo } from "./diseno";

/*
 * Avisos a Noah (la dueña): cortos, con el número de pedido y el link al pedido en el panel.
 * Sin datos de pago. El chat Visual los puede reemplazar sin tocar la lógica (core/emails).
 */

const precio = (centavos: number) => formatearPrecio(centavos).replace(/ /g, " ");
const medio = (d: DatosAviso) => (d.medioPago === "mercadopago" ? "Mercado Pago" : "transferencia");

const TEXTOS: Record<
  TipoAviso,
  (d: DatosAviso) => { asunto: string; titulo: string; parrafos: string[] }
> = {
  aviso_pedido_pagado: (d) => ({
    asunto: `Pedido pagado: ${d.numero}`,
    titulo: `¡Entró un pedido! ${d.numero}`,
    parrafos: [`${d.comprador} pagó ${precio(d.total)} por ${medio(d)}.`],
  }),
  aviso_comprobante: (d) => ({
    asunto: `Comprobante para revisar: ${d.numero}`,
    titulo: `Comprobante de ${d.numero}`,
    parrafos: [
      `${d.comprador} subió el comprobante de la transferencia por ${precio(d.total)}.`,
      "Fijate que la plata haya entrado y confirmá o rechazá el pago desde el panel.",
    ],
  }),
  aviso_pago_revisar: (d) => ({
    asunto: `Pago para revisar: ${d.numero}`,
    titulo: `Revisá el pago de ${d.numero}`,
    parrafos: [
      `Mercado Pago informó un pago de ${d.comprador} que no se pudo aplicar solo: el monto no coincide, el pedido ya estaba cancelado sin stock o ya estaba pagado con otro pago (en ese caso, devolvé el cobro de más).`,
      "Miralo en el panel y resolvelo.",
    ],
  }),
  aviso_stock_bajo: (d) => ({
    asunto: `Stock bajo después de ${d.numero}`,
    titulo: "Stock bajo",
    parrafos: [
      `Con el pedido ${d.numero}, estos productos quedaron con pocas unidades:`,
      ...d.stockBajo.map((p) => `${p.nombre}: ${p.stock === 0 ? "agotado" : `quedan ${p.stock}`}`),
    ],
  }),
};

function armar(tipo: TipoAviso, d: DatosAviso) {
  const { asunto, titulo, parrafos } = TEXTOS[tipo](d);
  const items = d.items.map((i) => `${i.nombre} (${i.formato}) × ${i.cantidad}`);
  const cuerpo =
    parrafos.map((p) => parrafo(p)).join("") +
    (tipo === "aviso_stock_bajo"
      ? ""
      : `<p style="margin:0 0 14px;font-family:${FUENTE_TEXTO};font-size:15px;line-height:1.55;color:${COLORES.trazoSuave}">${items.map(esc).join("<br />")}</p>`) +
    boton("Ver el pedido", d.linkPanel);
  const html =
    `<!doctype html><html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${esc(titulo)}</title></head>` +
    `<body style="margin:0;padding:24px 12px;background:${COLORES.blanco}">` +
    `<div style="max-width:600px;margin:0 auto;border:2.5px solid ${COLORES.trazo};border-radius:20px;padding:24px 28px">` +
    `<h1 style="margin:0 0 14px;font-family:${FUENTE_TITULOS};font-size:24px;color:${COLORES.trazo}">${esc(titulo)}</h1>` +
    cuerpo +
    `</div></body></html>`;
  const texto = [
    titulo,
    ...parrafos,
    tipo === "aviso_stock_bajo" ? "" : items.join("\n"),
    `Ver el pedido: ${d.linkPanel}`,
    "--",
    `${d.tienda} · aviso del panel`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { asunto, html, texto };
}

export const plantillasAvisos: PlantillasAvisos = {
  aviso_pedido_pagado: (d) => armar("aviso_pedido_pagado", d),
  aviso_comprobante: (d) => armar("aviso_comprobante", d),
  aviso_pago_revisar: (d) => armar("aviso_pago_revisar", d),
  aviso_stock_bajo: (d) => armar("aviso_stock_bajo", d),
};
