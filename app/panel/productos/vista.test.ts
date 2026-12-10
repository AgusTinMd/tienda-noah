import { describe, expect, it } from "vitest";
import type { BorradorProducto, FilaProductoPanel } from "./tipos";
import {
  filtrarProductos,
  hrefProductos,
  leerPrecio,
  leerVistaProductos,
  mover,
  precioEnCampo,
  revisarBorrador,
  tamanio,
} from "./vista";

describe("leerVistaProductos y hrefProductos", () => {
  it("van y vuelven", () => {
    const href = hrefProductos({ busqueda: "café", categoria: "c1" });
    expect(href).toBe("/panel/productos?q=caf%C3%A9&categoria=c1");
    const url = new URL(href, "http://x");
    expect(leerVistaProductos(Object.fromEntries(url.searchParams))).toEqual({
      busqueda: "café",
      categoria: "c1",
    });
    expect(hrefProductos()).toBe("/panel/productos");
  });
});

describe("filtrarProductos", () => {
  const fila = (id: string, nombre: string, categoria: string | null) =>
    ({
      id,
      nombre,
      categoria: categoria ? { id: categoria, nombre: categoria } : null,
    }) as FilaProductoPanel;
  const filas = [
    fila("1", "Print café", "prints"),
    fila("2", "Gato gris", "stickers"),
    fila("3", "Pin", null),
  ];

  it("busca sin importar tildes ni mayúsculas", () => {
    expect(filtrarProductos(filas, { busqueda: "CAFE", categoria: "" }).map((f) => f.id)).toEqual([
      "1",
    ]);
  });

  it("filtra por categoría o por las que no tienen", () => {
    expect(
      filtrarProductos(filas, { busqueda: "", categoria: "stickers" }).map((f) => f.id),
    ).toEqual(["2"]);
    expect(filtrarProductos(filas, { busqueda: "", categoria: "sin" }).map((f) => f.id)).toEqual([
      "3",
    ]);
  });
});

describe("leerPrecio y precioEnCampo", () => {
  it("entiende los formatos de precio de Argentina", () => {
    expect(leerPrecio("6.500")).toBe(650000);
    expect(leerPrecio("$ 6.500,5")).toBe(650050);
    expect(leerPrecio("6500")).toBe(650000);
    expect(leerPrecio("12.345.678")).toBe(1234567800);
  });

  it("rechaza lo que no es un precio", () => {
    for (const t of ["", "abc", "6,500.00", "6.50", "-3", "1,234"])
      expect(leerPrecio(t)).toBeNull();
  });

  it("muestra los centavos en el campo", () => {
    expect(precioEnCampo(650000)).toBe("6.500");
    expect(precioEnCampo(650050)).toBe("6.500,50");
    expect(leerPrecio(precioEnCampo(1234567))).toBe(1234567);
  });
});

describe("mover", () => {
  it("mueve sin cambiar la lista original", () => {
    const l = ["a", "b", "c"];
    expect(mover(l, 0, 2)).toEqual(["b", "c", "a"]);
    expect(mover(l, 2, 0)).toEqual(["c", "a", "b"]);
    expect(mover(l, 0, 5)).toEqual(l);
    expect(l).toEqual(["a", "b", "c"]);
  });
});

describe("revisarBorrador", () => {
  const base: BorradorProducto = {
    nombre: "Print",
    descripcion: "",
    categoriaId: null,
    visible: true,
    destacado: false,
    fotos: [],
    fisico: { precio: 650000, stock: 2 },
    digital: null,
  };
  const textos = { precioFisico: "6.500", stock: "2", precioDigital: "" };

  it("acepta un producto completo", () => {
    expect(revisarBorrador(base, textos)).toEqual({});
  });

  it("pide nombre, un formato, precio y stock", () => {
    expect(revisarBorrador({ ...base, nombre: " ", fisico: null }, textos)).toEqual({
      nombre: "Escribí el nombre.",
      formatos: "Activá al menos un formato: físico o digital.",
    });
    expect(revisarBorrador(base, { ...textos, precioFisico: "0", stock: "-1" })).toMatchObject({
      precioFisico: expect.any(String),
      stock: expect.any(String),
    });
    expect(
      revisarBorrador({ ...base, digital: { precio: 0, archivos: [] } }, textos).precioDigital,
    ).toBeDefined();
  });
});

describe("tamanio", () => {
  it("muestra KB o MB", () => {
    expect(tamanio(4_404_019)).toBe("4,2 MB");
    expect(tamanio(850_000)).toBe("830 KB");
    expect(tamanio(null)).toBe("");
  });
});
