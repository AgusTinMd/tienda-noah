import { describe, expect, it } from "vitest";
import { puntajeTexto, revisarResena, textoCantidad, textoEstrellas } from "./resenas";

describe("textos de puntaje", () => {
  it("usa coma y un decimal solo si hace falta", () => {
    expect(puntajeTexto(4.5)).toBe("4,5");
    expect(puntajeTexto(5)).toBe("5");
    expect(puntajeTexto(4.26)).toBe("4,3");
    expect(textoEstrellas(4.5)).toBe("4,5 de 5");
  });

  it("cuenta las reseñas en singular y plural", () => {
    expect(textoCantidad(1)).toBe("1 reseña");
    expect(textoCantidad(3)).toBe("3 reseñas");
    expect(textoCantidad(0)).toBe("0 reseñas");
  });
});

describe("revisarResena", () => {
  it("acepta un puntaje y un texto razonable", () => {
    expect(revisarResena({ puntaje: 4, texto: "Llegó muy bien cuidado." })).toEqual({});
  });

  it("pide el puntaje", () => {
    expect(
      revisarResena({ puntaje: null, texto: "Llegó muy bien cuidado." }).puntaje,
    ).toBeDefined();
    expect(revisarResena({ puntaje: 6, texto: "Llegó muy bien cuidado." }).puntaje).toBeDefined();
  });

  it("pide un texto ni muy corto ni muy largo", () => {
    expect(revisarResena({ puntaje: 5, texto: "  lindo  " }).texto).toMatch(/al menos/);
    expect(revisarResena({ puntaje: 5, texto: "a".repeat(1001) }).texto).toMatch(/hasta/);
  });
});
