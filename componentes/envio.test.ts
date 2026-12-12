import { describe, expect, it } from "vitest";
import type { OpcionEnvio } from "@/app/acciones/tipos";
import { masBarata, textoPlazo } from "./envio";

const andreani: OpcionEnvio = {
  empresa: "andreani",
  nombreEmpresa: "Andreani",
  costo: 520000,
  plazoEstimado: "3 a 5 días",
};
const correo: OpcionEnvio = {
  empresa: "correo_argentino",
  nombreEmpresa: "Correo Argentino",
  costo: 410000,
  plazoEstimado: "",
};

describe("opciones de envío", () => {
  it("elige la más barata y, si empatan, la primera", () => {
    expect(masBarata([andreani, correo])).toBe(correo);
    expect(masBarata([andreani, { ...correo, costo: 520000 }])).toBe(andreani);
    expect(masBarata([])).toBeNull();
  });

  it("arma el texto del plazo", () => {
    expect(textoPlazo(" 3 a 5 días ")).toBe("Tarda 3 a 5 días");
    expect(textoPlazo("")).toBe("");
  });
});
