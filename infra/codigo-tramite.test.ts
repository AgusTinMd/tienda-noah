import { describe, expect, it } from "vitest";
import { codigoDeTramite, LETRAS_CODIGO } from "./codigo-tramite";

describe("código del trámite de arrepentimiento", () => {
  it("es ARR- y 8 caracteres fáciles de dictar (sin 0/O, 1/I/L)", () => {
    for (let i = 0; i < 200; i++) {
      expect(codigoDeTramite()).toMatch(/^ARR-[2-9A-HJKMNP-Z]{8}$/);
    }
    expect(LETRAS_CODIGO).not.toMatch(/[01ILO]/);
  });

  it("no se repite", () => {
    const codigos = new Set(Array.from({ length: 1000 }, () => codigoDeTramite()));
    expect(codigos.size).toBe(1000);
  });
});
