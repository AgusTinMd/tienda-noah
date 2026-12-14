import { describe, expect, it } from "vitest";
import { datosPendientes, MARCADORES, type DatosLegales } from "./legales";

const completos = Object.fromEntries(
  Object.keys(MARCADORES).map((c) => [c, "dato"]),
) as unknown as DatosLegales;

describe("datos legales", () => {
  it("lista los que faltan, vacíos incluidos", () => {
    expect(datosPendientes({ ...completos, cuit: null, localidad: "  " })).toEqual([
      "cuit",
      "localidad",
    ]);
    expect(datosPendientes(completos)).toEqual([]);
  });

  it("mira solo los datos que usa cada página", () => {
    expect(datosPendientes({ ...completos, cuit: null }, ["emailContacto"])).toEqual([]);
  });

  it("todos los datos tienen marcador entre corchetes", () => {
    for (const m of Object.values(MARCADORES)) expect(m).toMatch(/^\[[A-ZÁÉÍÓÚ ]+\]$/);
  });
});
