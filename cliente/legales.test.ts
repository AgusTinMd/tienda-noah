import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { datosLegalesPorDefecto, datosPendientes, MARCADORES, type DatosLegales } from "./legales";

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

describe("valores por defecto", () => {
  it("la fila inicial de la migración tiene los mismos valores", () => {
    const sql = readFileSync(
      "prisma/migrations/20261226120000_datos_legales/migration.sql",
      "utf-8",
    );
    const valores = sql.slice(sql.indexOf("VALUES"));
    for (const [campo, valor] of Object.entries(datosLegalesPorDefecto)) {
      const literal = valor === null ? "NULL" : `'${valor.replace(/'/g, "''")}'`;
      expect(valores, campo).toContain(`    ${literal},\n`);
    }
  });

  it("el CUIT no se inventa", () => {
    expect(datosLegalesPorDefecto.cuit).toBeNull();
  });
});
