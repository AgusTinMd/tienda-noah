import { describe, expect, it } from "vitest";
import type { DatosAviso } from "@/core/emails/tipos";
import { TIPOS_AVISO } from "@/core/emails/tipos";
import { plantillasAvisos } from "./plantillas-avisos";

const datos: DatosAviso = {
  tienda: "Noah's space",
  numero: "NS-0012",
  linkPanel: "https://t/panel/pedidos/p1?a=1&b=2",
  comprador: "Ana <b>",
  total: 650000,
  medioPago: "transferencia",
  items: [{ nombre: "Print café", formato: "fisico", cantidad: 2 }],
  stockBajo: [
    { nombre: "Print café", stock: 2 },
    { nombre: "Pin", stock: 0 },
  ],
};

describe("plantillas de avisos a Noah", () => {
  it.each(TIPOS_AVISO)("%s: número en el asunto, link al panel y datos escapados", (tipo) => {
    const e = plantillasAvisos[tipo](datos);
    expect(e.asunto).toContain("NS-0012");
    expect(e.html).toContain('href="https://t/panel/pedidos/p1?a=1&amp;b=2"');
    expect(e.html).not.toContain("Ana <b>");
    expect(e.texto).toContain("https://t/panel/pedidos/p1?a=1&b=2");
  });

  it("pedido pagado dice quién, cuánto y cómo", () => {
    const e = plantillasAvisos.aviso_pedido_pagado(datos);
    expect(e.texto).toContain("Ana <b> pagó $");
    expect(e.texto).toContain("transferencia");
    expect(e.texto).toContain("Print café (fisico) × 2");
  });

  it("stock bajo lista los productos, con agotado si quedó en 0", () => {
    const e = plantillasAvisos.aviso_stock_bajo(datos);
    expect(e.texto).toContain("Print café: quedan 2");
    expect(e.texto).toContain("Pin: agotado");
  });
});
