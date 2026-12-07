import { describe, expect, it } from "vitest";
import { claveProvincia, normalizarCodigoPostal, PROVINCIAS, zonaPara } from "./zonas";
import type { ZonaEnvio } from "./tipos";

let id = 0;
function zona(datos: Partial<ZonaEnvio>): ZonaEnvio {
  id += 1;
  return {
    id: `zona-${id}`,
    nombre: `Zona ${id}`,
    provincias: [],
    codigosPostales: [],
    precio: 1000,
    plazoEstimado: "",
    activa: true,
    orden: 0,
    ...datos,
  };
}

describe("claveProvincia", () => {
  it("ignora mayúsculas, tildes y espacios de más", () => {
    expect(claveProvincia("  TUCUMÁN ")).toBe(claveProvincia("Tucuman"));
    expect(claveProvincia("Entre  Ríos")).toBe(claveProvincia("entre rios"));
  });

  it("reconoce las formas comunes de nombrar a CABA y a la provincia de Buenos Aires", () => {
    const caba = claveProvincia("Ciudad Autónoma de Buenos Aires");
    expect(claveProvincia("CABA")).toBe(caba);
    expect(claveProvincia("Capital Federal")).toBe(caba);
    expect(claveProvincia("Provincia de Buenos Aires")).toBe(claveProvincia("Buenos Aires"));
    expect(claveProvincia("Buenos Aires")).not.toBe(caba);
  });

  it("la lista de provincias tiene las 24 jurisdicciones", () => {
    expect(PROVINCIAS).toHaveLength(24);
    expect(new Set(PROVINCIAS.map(claveProvincia)).size).toBe(24);
  });
});

describe("normalizarCodigoPostal", () => {
  it("acepta el código de 4 dígitos y el CPA de 8 caracteres", () => {
    expect(normalizarCodigoPostal("4000")).toBe("4000");
    expect(normalizarCodigoPostal(" t4000abc ")).toBe("4000");
  });

  it("devuelve null si no es un código válido", () => {
    expect(normalizarCodigoPostal("")).toBeNull();
    expect(normalizarCodigoPostal("40")).toBeNull();
    expect(normalizarCodigoPostal("abcd")).toBeNull();
  });
});

describe("zonaPara", () => {
  const tucuman = zona({ nombre: "Tucumán", provincias: ["Tucumán"], precio: 2500 });
  const noa = zona({ nombre: "NOA", provincias: ["Salta", "Jujuy"], precio: 4000 });

  it("elige la zona por provincia", () => {
    expect(zonaPara([tucuman, noa], { provincia: "salta", codigoPostal: "4400" })?.nombre).toBe(
      "NOA",
    );
  });

  it("devuelve null si ninguna zona cubre la dirección", () => {
    expect(zonaPara([tucuman, noa], { provincia: "Chubut", codigoPostal: "9100" })).toBeNull();
  });

  it("ignora las zonas inactivas", () => {
    const inactiva = { ...tucuman, activa: false };
    expect(zonaPara([inactiva], { provincia: "Tucumán", codigoPostal: "4000" })).toBeNull();
  });

  it("una zona sin provincias no es un comodín", () => {
    const vacia = zona({ nombre: "Vacía" });
    expect(zonaPara([vacia], { provincia: "Tucumán", codigoPostal: "4000" })).toBeNull();
  });

  it("el código postal gana sobre la provincia, aunque esté en otra provincia", () => {
    const yerbaBuena = zona({ nombre: "Gran Tucumán", codigosPostales: ["4107"], orden: 9 });
    expect(
      zonaPara([tucuman, yerbaBuena], { provincia: "Tucumán", codigoPostal: "T4107XYZ" })?.nombre,
    ).toBe("Gran Tucumán");
  });

  it("si dos zonas empatan, gana la de menor orden", () => {
    const primera = zona({ nombre: "Primera", provincias: ["Tucumán"], orden: 1 });
    const segunda = zona({ nombre: "Segunda", provincias: ["Tucumán"], orden: 2 });
    expect(
      zonaPara([segunda, primera], { provincia: "Tucumán", codigoPostal: "4000" })?.nombre,
    ).toBe("Primera");
  });
});
