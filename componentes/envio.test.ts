import { describe, expect, it } from "vitest";
import { masBarata, nombreEmpresa, textoPlazo, type OpcionEnvio } from "./envio";

const andreani: OpcionEnvio = { empresa: "andreani", costo: 520000, plazoEstimado: "3 a 5 días" };
const correo: OpcionEnvio = { empresa: "correo_argentino", costo: 410000, plazoEstimado: "" };

describe("opciones de envío", () => {
  it("elige la más barata y, si empatan, la primera", () => {
    expect(masBarata([andreani, correo])).toBe(correo);
    expect(masBarata([andreani, { ...correo, costo: 520000 }])).toBe(andreani);
    expect(masBarata([])).toBeNull();
  });

  it("nombra las empresas y el plazo", () => {
    expect(nombreEmpresa("correo_argentino")).toBe("Correo Argentino");
    expect(nombreEmpresa("otra")).toBe("otra");
    expect(textoPlazo(" 3 a 5 días ")).toBe("Tarda 3 a 5 días");
    expect(textoPlazo("")).toBe("");
  });
});
