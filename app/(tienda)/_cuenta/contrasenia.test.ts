import { describe, expect, it } from "vitest";
import { revisarContraseniaNueva } from "./contrasenia";

describe("revisarContraseniaNueva", () => {
  it("acepta una contraseña válida repetida igual", () => {
    expect(revisarContraseniaNueva("gatitos123", "gatitos123")).toEqual({});
  });

  it("pide el mínimo y que coincidan", () => {
    expect(revisarContraseniaNueva("corta", "corta").contrasenia).toContain("al menos 8");
    expect(revisarContraseniaNueva("gatitos123", "gatitos12")).toEqual({
      repetida: "No coincide con la contraseña de arriba.",
    });
  });

  it("cuenta bytes para el máximo, no letras", () => {
    expect(revisarContraseniaNueva("ñ".repeat(40), "ñ".repeat(40)).contrasenia).toBeDefined();
    expect(revisarContraseniaNueva("a".repeat(72), "a".repeat(72))).toEqual({});
  });
});
