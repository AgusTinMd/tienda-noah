import { describe, expect, it } from "vitest";
import { avisoStock, opcionesDeFormato } from "./formato-producto";

const base = {
  formatoFisico: { precio: 450000, stock: 10 },
  formatoDigital: { precio: 200000 },
  disponibilidad: {
    fisico: { disponible: true, stock: 10 },
    digital: { disponible: true, stock: null },
  },
  agotado: false,
};

describe("opcionesDeFormato", () => {
  it("arma físico y digital con precio y disponibilidad", () => {
    const opciones = opcionesDeFormato(base);
    expect(opciones.map((o) => [o.formato, o.precio, o.disponible])).toEqual([
      ["fisico", 450000, true],
      ["digital", 200000, true],
    ]);
  });

  it("marca el físico agotado", () => {
    const opciones = opcionesDeFormato({
      ...base,
      disponibilidad: { ...base.disponibilidad, fisico: { disponible: false, stock: 0 } },
    });
    expect(opciones[0].disponible).toBe(false);
  });

  it("omite el formato que el producto no tiene", () => {
    expect(opcionesDeFormato({ ...base, formatoDigital: null }).map((o) => o.formato)).toEqual([
      "fisico",
    ]);
  });
});

describe("avisoStock", () => {
  it("no dice nada si hay stock de sobra", () => {
    expect(avisoStock(base)).toBeNull();
  });

  it("avisa cuando quedan pocas unidades", () => {
    const pocas = (stock: number) =>
      avisoStock({
        ...base,
        disponibilidad: { ...base.disponibilidad, fisico: { disponible: true, stock } },
      });
    expect(pocas(3)).toBe("Quedan 3 en físico.");
    expect(pocas(1)).toBe("Queda 1 en físico.");
  });

  it("avisa que solo queda el PNG", () => {
    expect(
      avisoStock({
        ...base,
        disponibilidad: { ...base.disponibilidad, fisico: { disponible: false, stock: 0 } },
      }),
    ).toBe("El formato físico se agotó. La versión en PNG sigue disponible.");
  });
});
