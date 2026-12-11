import { describe, expect, it } from "vitest";
import {
  primerNombre,
  puntajeTexto,
  revisarResena,
  textoCantidad,
  textoEstrellas,
  TOPES_RESENA,
} from "./resenas";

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
  });

  it("propone el primer nombre", () => {
    expect(primerNombre("  Camila Ruiz ")).toBe("Camila");
  });
});

describe("revisarResena", () => {
  const base = { puntaje: 4, texto: "", nombre: "Cami" };

  it("acepta puntaje y nombre, con el texto opcional", () => {
    expect(revisarResena(base)).toEqual({});
    expect(revisarResena({ ...base, texto: "Llegó muy bien." })).toEqual({});
  });

  it("pide el puntaje de 1 a 5", () => {
    expect(revisarResena({ ...base, puntaje: null }).puntaje).toBeDefined();
    expect(revisarResena({ ...base, puntaje: 6 }).puntaje).toBeDefined();
  });

  it("respeta los topes del texto y el nombre", () => {
    expect(
      revisarResena({ ...base, texto: "a".repeat(TOPES_RESENA.texto + 1) }).texto,
    ).toBeDefined();
    expect(revisarResena({ ...base, nombre: "  " }).nombre).toBeDefined();
    expect(
      revisarResena({ ...base, nombre: "a".repeat(TOPES_RESENA.nombre + 1) }).nombre,
    ).toBeDefined();
  });
});
