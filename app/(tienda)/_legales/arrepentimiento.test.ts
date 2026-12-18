import { describe, expect, it } from "vitest";
import { revisarArrepentimiento, type DatosArrepentimiento } from "./arrepentimiento";

const bien: DatosArrepentimiento = {
  numeroPedido: "NS-0012",
  email: "ana@gmail.com",
  nombre: "Ana Pérez",
  motivo: "",
};

describe("revisarArrepentimiento", () => {
  it("acepta datos completos, con o sin motivo", () => {
    expect(revisarArrepentimiento(bien)).toEqual({});
    expect(
      revisarArrepentimiento({ ...bien, numeroPedido: " ns0012 ", motivo: "Me equivoqué" }),
    ).toEqual({});
  });

  it("marca cada campo obligatorio vacío", () => {
    expect(
      Object.keys(revisarArrepentimiento({ numeroPedido: "", email: "", nombre: " ", motivo: "" })),
    ).toEqual(["numeroPedido", "email", "nombre"]);
  });

  it("revisa el formato del número y del email, y el largo del motivo", () => {
    const e = revisarArrepentimiento({
      ...bien,
      numeroPedido: "pedido de ayer",
      email: "ana@gmail",
      motivo: "x".repeat(1001),
    });
    expect(Object.keys(e)).toEqual(["numeroPedido", "email", "motivo"]);
  });

  it("revisa el email con la regla del servidor (emailValido)", () => {
    expect(revisarArrepentimiento({ ...bien, email: "d'angelo@gmail.com" })).toEqual({});
    expect(revisarArrepentimiento({ ...bien, email: "ana?cc=x@gmail.com" }).email).toMatch(
      /solo letras, números/,
    );
  });
});
