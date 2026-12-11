import { describe, expect, it } from "vitest";
import {
  accionDePedido,
  hrefPedidoDeCuenta,
  pedidoPago,
  primerNombre,
  resumenProductos,
  tonoEstado,
} from "./vista";

describe("tonoEstado", () => {
  it("destaca la transferencia que espera el comprobante", () => {
    expect(tonoEstado({ estado: "pendiente_pago", medioPago: "transferencia" })).toBe("acento");
    expect(tonoEstado({ estado: "pendiente_pago", medioPago: "mercadopago" })).toBe("neutro");
  });

  it("da un tono a cada estado", () => {
    const m = "mercadopago" as const;
    expect(tonoEstado({ estado: "en_revision", medioPago: m })).toBe("neutro");
    expect(tonoEstado({ estado: "pagado", medioPago: m })).toBe("exito");
    expect(tonoEstado({ estado: "despachado", medioPago: m })).toBe("banda");
    expect(tonoEstado({ estado: "entregado", medioPago: m })).toBe("exito");
    expect(tonoEstado({ estado: "cancelado", medioPago: m })).toBe("apagado");
  });
});

describe("pedidoPago", () => {
  it("solo con el pago hecho", () => {
    expect(pedidoPago({ estado: "pagado" })).toBe(true);
    expect(pedidoPago({ estado: "despachado" })).toBe(true);
    expect(pedidoPago({ estado: "entregado" })).toBe(true);
    expect(pedidoPago({ estado: "en_revision" })).toBe(false);
    expect(pedidoPago({ estado: "pendiente_pago" })).toBe(false);
    expect(pedidoPago({ estado: "cancelado" })).toBe(false);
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
