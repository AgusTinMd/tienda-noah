import { describe, expect, it } from "vitest";
import {
  planTarifas,
  TARIFAS_CORREO_ARGENTINO_PROVISORIAS,
  type ZonaConEmpresas,
} from "./tarifas-provisorias";

const zonas: ZonaConEmpresas[] = [
  { id: "z1", nombre: "Tucumán", empresas: ["andreani"] },
  { id: "z2", nombre: "NOA", empresas: ["andreani"] },
  { id: "z3", nombre: "Resto del país", empresas: ["andreani"] },
];

describe("tarifas provisorias de Correo Argentino", () => {
  it("los valores pedidos, en centavos", () => {
    expect(TARIFAS_CORREO_ARGENTINO_PROVISORIAS).toEqual([
      {
        zona: "Tucumán",
        empresa: "correo_argentino",
        precio: 270000,
        plazoEstimado: "3 a 6 días hábiles",
      },
      {
        zona: "NOA",
        empresa: "correo_argentino",
        precio: 450000,
        plazoEstimado: "5 a 8 días hábiles",
      },
      {
        zona: "Resto del país",
        empresa: "correo_argentino",
        precio: 590000,
        plazoEstimado: "6 a 10 días hábiles",
      },
    ]);
  });

  it("crea las que faltan en cada zona", () => {
    const plan = planTarifas(zonas, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    expect(plan.crear).toEqual([
      {
        zonaId: "z1",
        empresa: "correo_argentino",
        precio: 270000,
        plazoEstimado: "3 a 6 días hábiles",
      },
      {
        zonaId: "z2",
        empresa: "correo_argentino",
        precio: 450000,
        plazoEstimado: "5 a 8 días hábiles",
      },
      {
        zonaId: "z3",
        empresa: "correo_argentino",
        precio: 590000,
        plazoEstimado: "6 a 10 días hábiles",
      },
    ]);
    expect(plan).toMatchObject({ yaEstaban: [], sinZona: [] });
  });

  it("no pisa una tarifa que ya está (idempotente)", () => {
    const conCorreo = zonas.map((z) =>
      z.id === "z2" ? { ...z, empresas: ["andreani", "correo_argentino"] as const } : z,
    );
    const plan = planTarifas(conCorreo, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    expect(plan.crear.map((c) => c.zonaId)).toEqual(["z1", "z3"]);
    expect(plan.yaEstaban).toEqual(["NOA: correo_argentino"]);
  });

  it("compara el nombre sin mayúsculas ni espacios; si falta o se repite la zona, no toca nada", () => {
    const plan = planTarifas(
      [
        { id: "z1", nombre: " tucumán ", empresas: [] },
        { id: "z2", nombre: "NOA", empresas: [] },
        { id: "z2b", nombre: "noa", empresas: [] },
      ],
      TARIFAS_CORREO_ARGENTINO_PROVISORIAS,
    );
    expect(plan.crear.map((c) => c.zonaId)).toEqual(["z1"]);
    expect(plan.sinZona).toEqual(["NOA (hay 2 con ese nombre)", "Resto del país"]);
  });
});
