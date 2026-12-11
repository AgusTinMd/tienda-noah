import { describe, expect, it } from "vitest";
import {
  accionDePedido,
  estadoParaCliente,
  hrefPedidoDeCuenta,
  primerNombre,
  resumenProductos,
} from "./vista";

describe("estadoParaCliente", () => {
  it("distingue el pendiente según el medio de pago", () => {
    expect(estadoParaCliente({ estado: "pendiente_pago", medioPago: "transferencia" }).texto).toBe(
      "Falta el comprobante",
    );
    expect(estadoParaCliente({ estado: "pendiente_pago", medioPago: "mercadopago" }).texto).toBe(
      "Esperando el pago",
    );
  });

  it("nombra cada estado como lo lee quien compró", () => {
    const m = "mercadopago" as const;
    expect(estadoParaCliente({ estado: "en_revision", medioPago: m }).texto).toBe(
      "Revisando tu pago",
    );
    expect(estadoParaCliente({ estado: "despachado", medioPago: m })).toEqual({
      texto: "En camino",
      tono: "banda",
    });
    expect(estadoParaCliente({ estado: "entregado", medioPago: m }).texto).toBe("Entregado");
    expect(estadoParaCliente({ estado: "cancelado", medioPago: m }).tono).toBe("apagado");
  });
});

describe("accionDePedido", () => {
  it("destaca lo que falta hacer para pagar", () => {
    expect(accionDePedido({ estado: "pendiente_pago", medioPago: "transferencia" })).toEqual({
      texto: "Subir comprobante",
      destacada: true,
    });
    expect(accionDePedido({ estado: "pendiente_pago", medioPago: "mercadopago" })).toEqual({
      texto: "Pagar",
      destacada: true,
    });
  });

  it("con el pedido despachado ofrece seguir el envío; si no, verlo", () => {
    expect(accionDePedido({ estado: "despachado", medioPago: "mercadopago" }).texto).toBe(
      "Seguir el envío",
    );
    expect(accionDePedido({ estado: "pagado", medioPago: "mercadopago" })).toEqual({
      texto: "Ver pedido",
      destacada: false,
    });
  });
});

describe("resumenProductos", () => {
  it("une los nombres con comas y 'y'", () => {
    expect(resumenProductos([])).toBe("");
    expect(resumenProductos(["Print café"])).toBe("Print café");
    expect(resumenProductos(["Print café", "Gato gris"])).toBe("Print café y Gato gris");
    expect(resumenProductos(["A", "B", "C"])).toBe("A, B y C");
  });

  it("con muchos, nombra los primeros y cuenta el resto", () => {
    expect(resumenProductos(["A", "B", "C", "D", "E"])).toBe("A, B, C y 2 más");
  });
});

describe("otros", () => {
  it("arma el link al pedido y el primer nombre", () => {
    expect(hrefPedidoDeCuenta("a b")).toBe("/pedido/a%20b");
    expect(primerNombre("  Camila Ruiz ")).toBe("Camila");
    expect(primerNombre("")).toBe("");
  });
});
