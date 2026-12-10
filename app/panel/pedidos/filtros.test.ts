import { describe, expect, it } from "vitest";
import { filtroDe, hrefPedido, hrefPedidos, leerVista } from "./filtros";

describe("leerVista", () => {
  it("lee el filtro, la búsqueda y la página", () => {
    expect(leerVista({ ver: "por-revisar", q: " NS-0012 ", pagina: "3" })).toEqual({
      ver: "por-revisar",
      busqueda: "NS-0012",
      pagina: 3,
    });
  });

  it("lo que no entiende vuelve al valor por defecto", () => {
    expect(leerVista({ ver: "cualquiera", pagina: "-2" })).toEqual({
      ver: "todos",
      busqueda: "",
      pagina: 1,
    });
    expect(leerVista({ ver: ["entregados", "x"], pagina: "1.5" }).pagina).toBe(1);
  });
});

describe("hrefPedidos", () => {
  it("omite lo que está por defecto", () => {
    expect(hrefPedidos()).toBe("/panel/pedidos");
    expect(hrefPedidos({ ver: "todos", pagina: 1 })).toBe("/panel/pedidos");
  });

  it("arma la URL con el filtro, la búsqueda y la página", () => {
    expect(hrefPedidos({ ver: "para-despachar", busqueda: "ana@mail.com", pagina: 2 })).toBe(
      "/panel/pedidos?ver=para-despachar&q=ana%40mail.com&pagina=2",
    );
  });

  it("y leerVista la entiende de vuelta", () => {
    const url = new URL(hrefPedidos({ ver: "mercado-pago", busqueda: "12" }), "http://x");
    expect(leerVista(Object.fromEntries(url.searchParams))).toEqual({
      ver: "mercado-pago",
      busqueda: "12",
      pagina: 1,
    });
  });
});

describe("filtroDe", () => {
  it("traduce cada filtro a lo que espera listarPedidos", () => {
    expect(filtroDe({ ver: "por-revisar", busqueda: "", pagina: 1 })).toEqual({
      estado: "en_revision",
      busqueda: undefined,
      pagina: 1,
    });
    expect(filtroDe({ ver: "mercado-pago", busqueda: "ana", pagina: 2 })).toEqual({
      soloRevision: true,
      busqueda: "ana",
      pagina: 2,
    });
  });
});

describe("hrefPedido", () => {
  it("escapa el id", () => {
    expect(hrefPedido("abc/1")).toBe("/panel/pedidos/abc%2F1");
  });
});
