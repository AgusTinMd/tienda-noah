import { describe, expect, it } from "vitest";
import {
  FOTOS,
  slugDesde,
  slugLibre,
  slugValido,
  tipoDeFoto,
  validarCategoria,
  validarProducto,
} from "./panel-reglas";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n");
const HEIC = new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode("ftypheic"), 0, 0, 0, 0]);

describe("slug", () => {
  it("se arma del nombre: minúsculas, sin acentos ni símbolos, con guiones", () => {
    expect(slugDesde("  Print café: Dos Chicas & Ñandú!  ")).toBe("print-cafe-dos-chicas-nandu");
    expect(slugDesde("¡¡!!")).toBe("producto");
    expect(slugDesde("a".repeat(120))).toHaveLength(80);
  });

  it("valida el formato", () => {
    expect(slugValido("print-cafe-2")).toBe(true);
    expect(slugValido("Print-Cafe")).toBe(false);
    expect(slugValido("print--cafe")).toBe(false);
    expect(slugValido("-print")).toBe(false);
    expect(slugValido("")).toBe(false);
    expect(slugValido("a".repeat(81))).toBe(false);
  });

  it("si el slug está tomado, prueba con -2, -3...", async () => {
    const tomados = new Set(["print", "print-2"]);
    expect(await slugLibre("print", async (s) => tomados.has(s))).toBe("print-3");
    expect(await slugLibre("pin", async (s) => tomados.has(s))).toBe("pin");
  });
});

describe("validarProducto", () => {
  const datos = {
    nombre: "Print café",
    descripcion: "",
    fisico: { precio: 650000, stock: 2 },
    digital: null,
  };

  it("acepta un producto con nombre y al menos un formato", () => {
    expect(validarProducto(datos)).toBeNull();
    expect(validarProducto({ ...datos, fisico: null, digital: { precio: 250000 } })).toBeNull();
  });

  it("pide nombre, al menos un formato, precios positivos enteros y stock entero no negativo", () => {
    expect(validarProducto({ ...datos, nombre: "  " })).toBe("falta_nombre");
    expect(validarProducto({ ...datos, nombre: "x".repeat(121) })).toBe("nombre_largo");
    expect(validarProducto({ ...datos, descripcion: "x".repeat(5001) })).toBe("descripcion_larga");
    expect(validarProducto({ ...datos, fisico: null })).toBe("sin_formatos");
    expect(validarProducto({ ...datos, fisico: { precio: 0, stock: 1 } })).toBe("precio_invalido");
    expect(validarProducto({ ...datos, fisico: { precio: 10.5, stock: 1 } })).toBe(
      "precio_invalido",
    );
    expect(validarProducto({ ...datos, digital: { precio: -1 } })).toBe("precio_invalido");
    expect(validarProducto({ ...datos, fisico: { precio: 100, stock: -1 } })).toBe(
      "stock_invalido",
    );
    expect(validarProducto({ ...datos, fisico: { precio: 100, stock: 1.5 } })).toBe(
      "stock_invalido",
    );
  });
});

describe("validarCategoria", () => {
  it("pide nombre de hasta 60 caracteres", () => {
    expect(validarCategoria({ nombre: "Prints" })).toBeNull();
    expect(validarCategoria({ nombre: " " })).toBe("falta_nombre");
    expect(validarCategoria({ nombre: "x".repeat(61) })).toBe("nombre_largo");
  });
});

describe("fotos", () => {
  it("reconoce JPG, PNG y WebP por el contenido; no PDF ni HEIC (los navegadores no lo muestran)", () => {
    expect(tipoDeFoto(PNG)).toBe("image/png");
    expect(tipoDeFoto(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(tipoDeFoto(PDF)).toBeNull();
    expect(tipoDeFoto(HEIC)).toBeNull();
  });

  it("como mucho 5 MB y 10 fotos por producto", () => {
    expect(FOTOS.tamanioMaximoBytes).toBe(5 * 1024 * 1024);
    expect(FOTOS.maximoPorProducto).toBe(10);
  });
});
