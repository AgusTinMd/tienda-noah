import { describe, expect, it } from "vitest";
import { disponibilidadDe, estaAgotado, precioDe, precioDesde } from "./disponibilidad";
import { productoDePrueba } from "./pruebas/fabricas";

describe("disponibilidadDe", () => {
  it("un formato físico con stock está disponible y muestra cuántas unidades quedan", () => {
    const producto = productoDePrueba({ formatoFisico: { precio: 1000, stock: 3 } });
    expect(disponibilidadDe(producto, "fisico")).toEqual({ disponible: true, stock: 3 });
  });

  it("un formato físico con stock 0 no se vende (Agotado)", () => {
    const producto = productoDePrueba({ formatoFisico: { precio: 1000, stock: 0 } });
    expect(disponibilidadDe(producto, "fisico")).toEqual({ disponible: false, stock: 0 });
  });

  it("un formato físico sin stock cargado (mail club) no tiene límite", () => {
    const producto = productoDePrueba({ formatoFisico: { precio: 1000, stock: null } });
    expect(disponibilidadDe(producto, "fisico")).toEqual({ disponible: true, stock: null });
  });

  it("el formato digital no tiene límite", () => {
    const producto = productoDePrueba({ formatoDigital: { precio: 500, tieneArchivo: true } });
    expect(disponibilidadDe(producto, "digital")).toEqual({ disponible: true, stock: null });
  });

  it("un formato digital sin archivo cargado no se vende: es como si no existiera", () => {
    const producto = productoDePrueba({ formatoDigital: { precio: 500, tieneArchivo: false } });
    expect(disponibilidadDe(producto, "digital")).toBeNull();
    expect(precioDe(producto, "digital")).toBeNull();
    expect(precioDesde(producto)).toBeNull();
  });

  it("un formato que el producto no tiene devuelve null", () => {
    const producto = productoDePrueba({ formatoFisico: { precio: 1000, stock: 3 } });
    expect(disponibilidadDe(producto, "digital")).toBeNull();
  });
});

describe("estaAgotado", () => {
  it("está agotado si solo tiene formato físico y el stock es 0", () => {
    expect(estaAgotado(productoDePrueba({ formatoFisico: { precio: 1000, stock: 0 } }))).toBe(true);
  });

  it("no está agotado si el físico no tiene stock pero sí tiene digital", () => {
    const producto = productoDePrueba({
      formatoFisico: { precio: 1000, stock: 0 },
      formatoDigital: { precio: 500, tieneArchivo: true },
    });
    expect(estaAgotado(producto)).toBe(false);
  });

  it("no está agotado si hay stock", () => {
    expect(estaAgotado(productoDePrueba({ formatoFisico: { precio: 1000, stock: 1 } }))).toBe(
      false,
    );
  });
});

describe("precioDesde", () => {
  it("es el menor precio entre los formatos", () => {
    const producto = productoDePrueba({
      formatoFisico: { precio: 1000, stock: 0 },
      formatoDigital: { precio: 500, tieneArchivo: true },
    });
    expect(precioDesde(producto)).toBe(500);
  });

  it("es null si el producto no tiene formatos", () => {
    expect(precioDesde(productoDePrueba({}))).toBeNull();
  });
});
