import { describe, expect, it } from "vitest";
import { codificarCarrito, decodificarCarrito } from "./carrito-cookie";

const items = [
  {
    productoId: "cmx9qprpo0004zwsm1dnpua27",
    formato: "fisico" as const,
    cantidad: 2,
    precioVisto: 80000,
  },
  {
    productoId: "cmx9qpsal0009zwsmkefwudhe",
    formato: "digital" as const,
    cantidad: 1,
    precioVisto: 250000,
  },
];

describe("cookie del carrito", () => {
  it("guarda y lee el mismo carrito", () => {
    expect(decodificarCarrito(codificarCarrito(items))).toEqual(items);
  });

  it("el valor es seguro para una cookie (base64url)", () => {
    expect(codificarCarrito(items)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("un carrito lleno entra holgado en una cookie de 4 KB", () => {
    const lleno = Array.from({ length: 30 }, (_, i) => ({
      productoId: `cmx9qprpo0004zwsm1dnpua${String(i).padStart(2, "0")}`,
      formato: "fisico" as const,
      cantidad: 99,
      precioVisto: 99999999,
    }));
    expect(codificarCarrito(lleno).length).toBeLessThan(3000);
  });

  it("si la cookie falta o está rota, el carrito está vacío", () => {
    expect(decodificarCarrito(undefined)).toEqual([]);
    expect(decodificarCarrito("")).toEqual([]);
    expect(decodificarCarrito("no-es-base64-json!!")).toEqual([]);
    expect(decodificarCarrito(Buffer.from('{"a":1}').toString("base64url"))).toEqual([]);
  });
});
