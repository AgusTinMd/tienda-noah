import { describe, expect, it } from "vitest";
import { aFiltrosProductos, leerFiltros, urlTienda } from "./filtros-catalogo";

describe("leerFiltros", () => {
  it("lee los filtros conocidos", () => {
    expect(
      leerFiltros({
        categoria: "prints",
        q: " gato ",
        formato: "digital",
        disponibles: "1",
        orden: "nuevos",
      }),
    ).toEqual({
      categoria: "prints",
      q: "gato",
      formato: "digital",
      disponibles: "1",
      orden: "nuevos",
    });
  });

  it("ignora valores inválidos y usa el orden por defecto", () => {
    expect(leerFiltros({ formato: "vinilo", disponibles: "si", orden: "azar" })).toEqual({
      categoria: "",
      q: "",
      formato: "",
      disponibles: "",
      orden: "destacados",
    });
  });

  it("toma el primer valor si el parámetro viene repetido", () => {
    expect(leerFiltros({ categoria: ["pins", "prints"] }).categoria).toBe("pins");
  });
});

describe("aFiltrosProductos", () => {
  it("no manda los filtros vacíos", () => {
    expect(aFiltrosProductos(leerFiltros({}))).toEqual({
      categoriaSlug: undefined,
      texto: undefined,
      formato: undefined,
      soloDisponibles: undefined,
      orden: "destacados",
    });
  });
});

describe("urlTienda", () => {
  it("arma la URL sin vacíos ni el orden por defecto", () => {
    expect(urlTienda({ categoria: "prints", q: "", orden: "destacados" })).toBe(
      "/tienda?categoria=prints",
    );
    expect(urlTienda({ q: "gato con corona", orden: "nuevos" })).toBe(
      "/tienda?q=gato+con+corona&orden=nuevos",
    );
    expect(urlTienda({})).toBe("/tienda");
  });
});
