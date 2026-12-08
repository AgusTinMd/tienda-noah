import { describe, expect, it } from "vitest";
import { formatearPrecio, nombreMes } from "./formato";

describe("formatearPrecio", () => {
  it("muestra pesos con separador de miles y sin centavos cuando no hay", () => {
    expect(formatearPrecio(150000)).toBe("$ 1.500");
  });

  it("muestra los centavos cuando los hay", () => {
    expect(formatearPrecio(150050)).toBe("$ 1.500,5");
  });
});

describe("nombreMes", () => {
  it("devuelve el nombre del mes en minúscula", () => {
    expect(nombreMes("2026-12")).toBe("diciembre");
    expect(nombreMes("2027-01")).toBe("enero");
  });

  it("rechaza un mes inválido", () => {
    expect(() => nombreMes("2026-13")).toThrow(RangeError);
  });
});
