import { describe, expect, it } from "vitest";
import {
  aFiltrosProductos,
  leerFiltros,
  leerPesos,
  textoPrecio,
  urlTienda,
} from "./filtros-catalogo";

describe("leerFiltros", () => {
  it("lee los filtros conocidos", () => {
    expect(
      leerFiltros({
        categoria: "prints",
        q: " gato ",
        formato: "digital",
        disponibles: "1",
        precioMin: "1000",
        precioMax: "5.000",
        orden: "nuevos",
      }),
    ).toEqual({
      categoria: "prints",
      q: "gato",
      formato: "digital",
      disponibles: "1",
      precioMin: "1000",
      precioMax: "5000",
      orden: "nuevos",
    });
  });

  it("ignora valores inválidos y usa el orden por defecto", () => {
    expect(
      leerFiltros({ formato: "vinilo", disponibles: "si", precioMin: "barato", orden: "azar" }),
    ).toEqual({
      categoria: "",
      q: "",
      formato: "",
      disponibles: "",
      precioMin: "",
      precioMax: "",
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
      precioMin: undefined,
      precioMax: undefined,
      orden: "destacados",
    });
  });

  it("manda el rango de precio en centavos", () => {
    const f = aFiltrosProductos(leerFiltros({ precioMin: "1.500", precioMax: "4000" }));
    expect(f.precioMin).toBe(150000);
    expect(f.precioMax).toBe(400000);
  });
});

describe("leerPesos", () => {
  it("se queda con los pesos enteros, como los escribe la gente", () => {
    expect(leerPesos("2.500")).toBe("2500");
    expect(leerPesos("$ 2500")).toBe("2500");
    expect(leerPesos("2500,50")).toBe("2500");
    expect(leerPesos("007")).toBe("7");
    expect(leerPesos(["300", "900"])).toBe("300");
  });

  it("sin número no hay límite, y corta montos absurdos", () => {
    expect(leerPesos("")).toBe("");
    expect(leerPesos("gratis")).toBe("");
    expect(leerPesos(undefined)).toBe("");
    expect(leerPesos("12345678901234")).toBe("123456789");
  });
});

describe("textoPrecio", () => {
  const f = (n: number) => `$${n}`;
  it("arma el chip según el rango", () => {
    expect(textoPrecio({ precioMin: "1000", precioMax: "" }, f)).toBe("Desde $1000");
    expect(textoPrecio({ precioMin: "", precioMax: "5000" }, f)).toBe("Hasta $5000");
    expect(textoPrecio({ precioMin: "1000", precioMax: "5000" }, f)).toBe("$1000 a $5000");
    expect(textoPrecio({ precioMin: "5000", precioMax: "1000" }, f)).toBe("$1000 a $5000");
    expect(textoPrecio({ precioMin: "", precioMax: "" }, f)).toBeNull();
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
    expect(urlTienda({ precioMin: "1000", precioMax: "" })).toBe("/tienda?precioMin=1000");
  });
});
