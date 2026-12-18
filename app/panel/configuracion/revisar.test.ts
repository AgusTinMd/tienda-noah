import { describe, expect, it } from "vitest";
import { normalizar, revisarConfiguracion } from "./revisar";
import type { Configuracion } from "./tipos";

// CBU con los dígitos verificadores bien.
const CBU = "2850590940090418135201";

const base: Configuracion = {
  alias: "noahs.space.mp",
  cbu: CBU,
  titular: "Noah",
  banco: "Macro",
  umbralStockBajo: 3,
  diaCorteMailClub: 20,
  emailAvisos: "noah@ejemplo.com",
  telefonoAvisos: "3815550100",
  avisosWhatsapp: true,
};
const textos = { umbralStockBajo: "3", diaCorteMailClub: "20" };

describe("normalizar", () => {
  it("saca espacios y guiones del CBU y del teléfono y pasa los números", () => {
    const n = normalizar(
      { ...base, cbu: " 2850590-9 40090418135201 ", telefonoAvisos: "381 555-0100" },
      { umbralStockBajo: " 5 ", diaCorteMailClub: "15" },
    );
    expect(n.cbu).toBe(CBU);
    expect(n.telefonoAvisos).toBe("3815550100");
    expect(n.umbralStockBajo).toBe(5);
    expect(n.diaCorteMailClub).toBe(15);
  });
});

describe("revisarConfiguracion", () => {
  it("acepta una configuración completa", () => {
    expect(revisarConfiguracion(base, textos)).toEqual({});
  });

  it("acepta sin datos bancarios, pero no a medias", () => {
    expect(revisarConfiguracion({ ...base, alias: "", cbu: "", titular: "" }, textos)).toEqual({});
    expect(Object.keys(revisarConfiguracion({ ...base, cbu: "", titular: "" }, textos))).toEqual([
      "cbu",
      "titular",
    ]);
  });

  it("revisa el formato del alias y los dígitos verificadores del CBU", () => {
    const e = revisarConfiguracion(
      { ...base, alias: "a b", cbu: "2850590940090418135202" },
      textos,
    );
    expect(e.alias).toBeDefined();
    expect(e.cbu).toContain("alguno no coincide");
    expect(revisarConfiguracion({ ...base, cbu: "123" }, textos).cbu).toContain("escribiste 3");
  });

  it("WhatsApp encendido necesita el teléfono; el email es opcional", () => {
    const sinDatos = { ...base, emailAvisos: "", telefonoAvisos: "" };
    expect(revisarConfiguracion(sinDatos, textos)).toEqual({
      telefonoAvisos: "Escribí tu número para activar los avisos por WhatsApp.",
    });
    expect(revisarConfiguracion({ ...sinDatos, avisosWhatsapp: false }, textos)).toEqual({});
    expect(
      revisarConfiguracion({ ...base, emailAvisos: "noah@" }, textos).emailAvisos,
    ).toBeDefined();
    expect(
      revisarConfiguracion({ ...base, emailAvisos: "noah?cc=x@ejemplo.com" }, textos).emailAvisos,
    ).toBeDefined();
    expect(revisarConfiguracion({ ...base, emailAvisos: "d'angelo@ejemplo.com" }, textos)).toEqual(
      {},
    );
  });

  it("pide números enteros en su rango", () => {
    const e = revisarConfiguracion(base, { umbralStockBajo: "-1", diaCorteMailClub: "29" });
    expect(e.umbralStockBajo).toBeDefined();
    expect(e.diaCorteMailClub).toBeDefined();
    expect(revisarConfiguracion(base, { umbralStockBajo: "0", diaCorteMailClub: "1" })).toEqual({});
  });
});
