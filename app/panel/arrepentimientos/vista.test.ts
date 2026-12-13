import { describe, expect, it } from "vitest";
import type { FilaArrepentimientoPanel } from "@/app/acciones/tipos";
import { hrefArrepentimientos, leerVista, marcasDe, textoDias } from "./vista";

const pedido = {
  id: "p1",
  numero: "NS-0012",
  estado: "entregado" as const,
  diasDesdeCompra: 9,
  diasDesdeEntrega: 3,
  dentroDelPlazo: true,
};
const fila: FilaArrepentimientoPanel = {
  id: "a1",
  codigo: "ARR-1",
  creadaEn: new Date(0),
  nombre: "Ana",
  email: "ana@tienda.test",
  numeroPedido: "NS-0012",
  motivo: null,
  estado: "pendiente",
  nota: null,
  actualizadaEn: null,
  coincide: true,
  pedido,
};

describe("lista de arrepentimientos", () => {
  it("lee el filtro: pendientes por defecto, todas o un estado; página desde 1", () => {
    expect(leerVista({})).toEqual({ estado: "pendiente", pagina: 1 });
    expect(leerVista({ estado: "todas", pagina: "3" })).toEqual({ estado: "todas", pagina: 3 });
    expect(leerVista({ estado: "inventado", pagina: "-2" })).toEqual({
      estado: "pendiente",
      pagina: 1,
    });
  });

  it("arma los links sin parámetros de más", () => {
    expect(hrefArrepentimientos()).toBe("/panel/arrepentimientos");
    expect(hrefArrepentimientos({ estado: "resuelta", pagina: 2 })).toBe(
      "/panel/arrepentimientos?estado=resuelta&pagina=2",
    );
  });

  it("marca sin coincidencia, fuera de plazo y sin emails", () => {
    expect(marcasDe(fila)).toEqual([]);
    expect(marcasDe({ ...fila, coincide: false, pedido: null }).map((m) => m.texto)).toEqual([
      "Sin coincidencia",
    ]);
    const tarde = { ...fila, pedido: { ...pedido, diasDesdeEntrega: 14, dentroDelPlazo: false } };
    expect(marcasDe(tarde)[0]).toMatchObject({ texto: "Fuera de plazo" });
    expect(marcasDe(tarde)[0].detalle).toContain("a los 14 días de la entrega");
    expect(marcasDe({ ...fila, sinEmails: true }).map((m) => m.texto)).toEqual(["Sin emails"]);
    expect(marcasDe({ ...fila, limitada: true }).map((m) => m.texto)).toEqual(["Sin emails"]);
  });

  it("cuenta los días desde la entrega, o desde la compra si no figura entregado", () => {
    expect(textoDias({ ...pedido, diasDesdeEntrega: 1 })).toBe("a los 1 día de la entrega");
    expect(textoDias({ ...pedido, diasDesdeEntrega: null, diasDesdeCompra: 12 })).toBe(
      "a los 12 días de la compra (no figura entregado)",
    );
  });
});
