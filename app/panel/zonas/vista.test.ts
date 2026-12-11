import { describe, expect, it } from "vitest";
import { PROVINCIAS } from "@/core/envios/zonas";
import { enLista, leerCodigosPostales, provinciasSinZona, resumenProvincias } from "./vista";

describe("provinciasSinZona", () => {
  it("cuenta solo las zonas activas y compara sin tildes", () => {
    const sinZona = provinciasSinZona([
      { activa: true, provincias: PROVINCIAS.filter((p) => p !== "Misiones" && p !== "Tucumán") },
      { activa: true, provincias: ["tucuman"] },
      { activa: false, provincias: ["Misiones"] },
    ]);
    expect(sinZona).toEqual(["Misiones"]);
  });

  it("sin zonas, faltan todas", () => {
    expect(provinciasSinZona([])).toHaveLength(24);
  });
});

describe("resumenProvincias", () => {
  it("resume las listas largas", () => {
    expect(resumenProvincias(["Salta"])).toBe("Salta");
    expect(resumenProvincias(["Salta", "Jujuy"])).toBe("Salta y Jujuy");
    expect(resumenProvincias(["Salta", "Jujuy", "Chaco", "Formosa", "Catamarca", "La Rioja"])).toBe(
      "Salta, Jujuy, Chaco, Formosa y 2 más",
    );
    expect(resumenProvincias([])).toBe("Sin provincias");
    expect(resumenProvincias([...PROVINCIAS])).toBe("Todo el país");
  });

  it("enLista arma la lista con y", () => {
    expect(enLista(["Misiones", "Corrientes"])).toBe("Misiones y Corrientes");
    expect(enLista(["A", "B", "C"])).toBe("A, B y C");
  });
});

describe("leerCodigosPostales", () => {
  it("acepta códigos de 4 números y CPA, sin repetir", () => {
    expect(leerCodigosPostales("4000, T4000ABC\n4107 ;5000")).toEqual({
      codigos: ["4000", "4107", "5000"],
      invalidos: [],
    });
  });

  it("acepta rangos, con o sin espacios, pero no al revés", () => {
    expect(leerCodigosPostales("4000-4199, 5000 - 5010, 4199-4000")).toEqual({
      codigos: ["4000-4199", "5000-5010"],
      invalidos: ["4199-4000"],
    });
  });

  it("separa lo que no entiende", () => {
    expect(leerCodigosPostales("4000 40 abcd")).toEqual({
      codigos: ["4000"],
      invalidos: ["40", "abcd"],
    });
    expect(leerCodigosPostales("  ")).toEqual({ codigos: [], invalidos: [] });
  });
});
