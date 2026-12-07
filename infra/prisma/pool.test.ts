import { describe, expect, it } from "vitest";
import { opcionesDePool } from "./pool";

describe("opcionesDePool", () => {
  it("usa pocas conexiones por instancia si no se configura nada", () => {
    expect(opcionesDePool({})).toEqual({ max: 3 });
  });

  it("respeta DB_POOL_MAX si es un entero positivo", () => {
    expect(opcionesDePool({ DB_POOL_MAX: "8" })).toEqual({ max: 8 });
  });

  it("ignora valores inválidos y usa el valor por defecto", () => {
    for (const valor of ["", "0", "-2", "abc", "2.5"]) {
      expect(opcionesDePool({ DB_POOL_MAX: valor })).toEqual({ max: 3 });
    }
  });
});
