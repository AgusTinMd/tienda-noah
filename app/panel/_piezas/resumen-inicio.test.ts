import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { EmailPerdidoPanel, ResumenPanel } from "@/app/acciones/tipos";
import { NOMBRES_EMAIL } from "@/core/emails/tipos";
import { PANEL } from "@/core/pedidos/panel";
import { eraParaElComprador, hayPendientes, pendientesDe, ResumenInicio } from "./ResumenInicio";

// El dibujo es un .png importado: fuera de Next no trae su tamaño.
vi.mock("@/componentes/GatoAsomado", () => ({ GatoAsomado: () => null }));

const vacio: ResumenPanel = {
  comprobantesPorRevisar: 0,
  pagosParaRevisar: 0,
  paraDespachar: 0,
  transferenciasPorVencer: 0,
  umbralStockBajo: 3,
  stockBajo: [],
  emailsPerdidos: [],
};

const alComprador: EmailPerdidoPanel = {
  pedidoId: "ped/12",
  numero: "NS-0012",
  texto: NOMBRES_EMAIL.pago_confirmado,
  creadoEn: new Date("2026-12-07T14:00:00Z"),
};
const aLaTienda: EmailPerdidoPanel = {
  pedidoId: "ped9",
  numero: "NS-0009",
  texto: NOMBRES_EMAIL.aviso_stock_bajo,
  creadoEn: new Date("2026-12-06T14:00:00Z"),
};

const html = (emailsPerdidos: EmailPerdidoPanel[]) =>
  renderToStaticMarkup(
    createElement(ResumenInicio, {
      resumen: { ...vacio, emailsPerdidos },
      nombre: "Noah",
      fecha: "Miércoles 9 de diciembre",
    }),
  );

describe("emails que no se pudieron enviar, en el inicio del panel", () => {
  it("cuentan como pendientes, sin sumarse al número rojo de Pedidos", () => {
    expect(hayPendientes(vacio)).toBe(false);
    const r = { ...vacio, emailsPerdidos: [alComprador] };
    expect(hayPendientes(r)).toBe(true);
    expect(pendientesDe(r)).toBe(0);
  });

  it("sin emails perdidos ni otra cosa, dice que está todo al día", () => {
    const h = html([]);
    expect(h).toContain("Todo al día");
    expect(h).not.toContain("no se pudo enviar");
  });

  it("dice qué email era, de qué pedido, cuándo, y que hay que escribirle a quien compró", () => {
    const h = html([alComprador]);
    expect(h).not.toContain("Todo al día");
    expect(h).toContain("Un email no se pudo enviar");
    expect(h).toContain("No se pudo enviar y no se va a reintentar.");
    expect(h).toContain("Pago confirmado, al comprador");
    expect(h).toContain("7 de diciembre");
    expect(h).toContain("escribile vos");
    expect(h).toContain('href="/panel/pedidos/ped%2F12"');
    expect(h).toContain("Ver el pedido NS-0012");
    expect(h).not.toContain("avisos a la tienda");
  });

  it("si solo era un aviso a la tienda, no manda a escribirle a nadie", () => {
    const h = html([aLaTienda]);
    expect(h).toContain("Los avisos a la tienda eran para vos");
    expect(h).not.toContain("escribile");
  });

  it("con varios, respeta el orden que llega y explica los dos casos", () => {
    const h = html([alComprador, aLaTienda]);
    expect(h).toContain("Emails que no se pudieron enviar");
    expect(h).toContain("No se pudieron enviar y no se van a reintentar.");
    expect(h.indexOf("NS-0012")).toBeLessThan(h.indexOf("NS-0009"));
    expect(h).toContain("escribile vos");
    expect(h).toContain("Los avisos a la tienda eran para vos");
  });

  it("con la lista llena dice que puede haber más", () => {
    const lista = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ ...alComprador, pedidoId: `p${i}` }));
    expect(html(lista(PANEL.maxEmailsPerdidos))).toContain("o más");
    expect(html(lista(PANEL.maxEmailsPerdidos - 1))).not.toContain("o más");
  });

  it("reconoce para quién era cada email: si cambia un nombre, hay que revisar esto", () => {
    for (const [tipo, texto] of Object.entries(NOMBRES_EMAIL)) {
      expect(eraParaElComprador({ texto }), tipo).toBe(!tipo.startsWith("aviso_"));
    }
  });
});
